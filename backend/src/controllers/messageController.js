import { messageRepository } from '../repositories/messageRepository.js';
import { conversationRepository } from '../repositories/conversationRepository.js';
import { MessageModel } from '../models/Message.js';
import { ConversationModel } from '../models/Conversation.js';
import { isDatabaseConnected } from '../database/db.js';
import { userRepository } from '../repositories/userRepository.js';

export const messageController = {
  async getMessages(req, res) {
    try {
      const { conversationId } = req.params;

      const isMember = await conversationRepository.isMember(conversationId, req.user.id);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: You are not a member of this conversation.' });
      }

      const messages = await messageRepository.findByConversationId(conversationId);
      return res.status(200).json({ messages });
    } catch (error) {
      console.error('Error fetching messages:', error);
      return res.status(500).json({ message: 'Failed to retrieve messages.' });
    }
  },

  async sendMessage(req, res) {
    try {
      const { conversationId } = req.params;
      const { text } = req.body;

      if ((!text || !text.trim()) && !req.body.attachments?.length) {
        return res.status(400).json({ message: 'Message text cannot be empty.' });
      }

      const isMember = await conversationRepository.isMember(conversationId, req.user.id);
      if (!isMember) {
        return res.status(403).json({ message: 'Access denied: You are not a member of this conversation.' });
      }

      const message = await messageRepository.create({
        conversationId,
        senderId: req.user.id,
        text: text.trim()
      });

      // Update conversation's last message summary
      const summary = {
        id: message.id,
        text: message.text,
        senderId: message.senderId,
        senderName: req.user.fullName || req.user.username,
        createdAt: message.createdAt
      };
      await conversationRepository.setLastMessage(conversationId, summary);

      // Save message + update conversation lastMessage in MongoDB
      if (isDatabaseConnected()) {
        await MessageModel.updateOne(
          { _id: message.id },
          { $setOnInsert: { _id: message.id, conversationId, senderId: req.user.id, text: message.text, createdAt: message.createdAt } },
          { upsert: true }
        );
        await ConversationModel.findByIdAndUpdate(conversationId, { lastMessage: summary });
      }

      // Increment unread counts for all other members
      await conversationRepository.incrementUnread(conversationId, req.user.id);

      const io = req.app.get('io');
      if (io) {
        // Broadcast message to room
        io.to(`conversation:${conversationId}`).emit('message:new', { message });

        // Notify each participant about conversation update (last message + unread count)
        const conv = await conversationRepository.findById(conversationId);
        if (conv) {
          for (const p of conv.participants) {
            const enriched = await conversationRepository.enrichConversation(conv, p.userId);
            io.to(`user:${p.userId}`).emit('conversation:updated', { conversation: enriched });
          }
        }
      }

      return res.status(201).json({ message });
    } catch (error) {
      console.error('Error sending message:', error);
      return res.status(500).json({ message: 'Failed to send message.' });
    }
  },

  async editMessage(req, res) {
    try {
      const { id } = req.params;
      const { text } = req.body;

      if (!text || !text.trim()) {
        return res.status(400).json({ message: 'Message text cannot be empty.' });
      }

      const existing = await messageRepository.findById(id);
      if (!existing) {
        return res.status(404).json({ message: 'Message not found.' });
      }

      // Security check: Only author can edit own message
      if (String(existing.senderId) !== String(req.user.id)) {
        return res.status(403).json({ message: 'Permission denied: You can only edit your own messages.' });
      }
      if (!(await conversationRepository.isMember(existing.conversationId, req.user.id))) {
        return res.status(403).json({ message: 'You are no longer a member of this conversation.' });
      }

      if (existing.isDeleted) {
        return res.status(400).json({ message: 'Cannot edit a deleted message.' });
      }

      const updated = await messageRepository.update(id, { text });

      // Sync edit to MongoDB
      if (isDatabaseConnected()) {
        MessageModel.findByIdAndUpdate(id, { text: text.trim(), isEdited: true, editedAt: new Date() }).catch(() => {});
      }

      const io = req.app.get('io');
      if (io) {
        io.to(`conversation:${existing.conversationId}`).emit('message:updated', { message: updated });
      }

      return res.status(200).json({ message: updated });
    } catch (error) {
      console.error('Error editing message:', error);
      return res.status(500).json({ message: 'Failed to edit message.' });
    }
  },

  async deleteMessage(req, res) {
    try {
      const { id } = req.params;

      const existing = await messageRepository.findById(id);
      if (!existing) {
        return res.status(404).json({ message: 'Message not found.' });
      }

      // Security check: Only author can delete own message
      if (String(existing.senderId) !== String(req.user.id)) {
        return res.status(403).json({ message: 'Permission denied: You can only delete your own messages.' });
      }
      if (!(await conversationRepository.isMember(existing.conversationId, req.user.id))) {
        return res.status(403).json({ message: 'You are no longer a member of this conversation.' });
      }

      const deleted = await messageRepository.delete(id);

      // Persist the soft-delete before returning success. Previously this write was
      // fire-and-forget, so a refresh/restart could bring the message back.
      if (isDatabaseConnected()) {
        await MessageModel.findByIdAndUpdate(
          id,
          { $set: { isDeleted: true, text: 'This message was deleted', deletedAt: deleted.deletedAt || new Date() } },
          { new: true }
        );
      }

      const io = req.app.get('io');
      if (io) {
        io.to(`conversation:${existing.conversationId}`).emit('message:deleted', { message: deleted });
      }

      return res.status(200).json({ message: deleted });
    } catch (error) {
      console.error('Error deleting message:', error);
      return res.status(500).json({ message: 'Failed to delete message.' });
    }
  },

  async toggleReaction(req, res) {
    try {
      const { id } = req.params;
      const { emoji } = req.body;

      if (!emoji) {
        return res.status(400).json({ message: 'Emoji is required.' });
      }

      const existing = await messageRepository.findById(id);
      if (!existing) {
        return res.status(404).json({ message: 'Message not found.' });
      }

      const isMember = await conversationRepository.isMember(existing.conversationId, req.user.id);
      if (!isMember) {
        return res.status(403).json({ message: 'Not a member of this conversation.' });
      }

      const updated = await messageRepository.toggleReaction(id, {
        userId: req.user.id,
        username: req.user.fullName || req.user.username,
        emoji
      });
      if (!updated) return res.status(400).json({ message: 'Cannot react to a deleted message.' });
      if (isDatabaseConnected()) {
        await MessageModel.findByIdAndUpdate(id, { $set: { reactions: updated.reactions } }, { new: true });
      }

      const io = req.app.get('io');
      if (io) {
        io.to(`conversation:${existing.conversationId}`).emit('message:reaction', {
          messageId: id,
          conversationId: existing.conversationId,
          reactions: updated.reactions
        });
      }

      return res.status(200).json({ message: updated });
    } catch (error) {
      console.error('Error toggling reaction:', error);
      return res.status(500).json({ message: 'Failed to toggle reaction.' });
    }
  },

  async searchMessages(req, res) {
    try {
      const { conversationId, q } = req.query;
      const query = String(q || '').trim();
      if (!conversationId || query.length < 2) return res.status(400).json({ message: 'conversationId and a search query of at least 2 characters are required.' });
      if (!(await conversationRepository.isMember(conversationId, req.user.id))) return res.status(403).json({ message: 'Not a conversation member.' });
      let messages = await messageRepository.search(conversationId, query);
      if (isDatabaseConnected()) {
        let docs = [];
        try {
          docs = await MessageModel.find({ conversationId, isDeleted: { $ne: true }, $text: { $search: query } }).sort({ createdAt: -1 }).limit(100).lean();
        } catch {
          docs = [];
        }
        if (!docs.length) {
          const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          docs = await MessageModel.find({ conversationId, isDeleted: { $ne: true }, text: { $regex: escaped, $options: 'i' } }).sort({ createdAt: -1 }).limit(100).lean();
        }
        if (docs.length) {
          messages = await Promise.all(docs.map(async (m) => {
            const sender = await userRepository.findById(m.senderId);
            return { id: String(m._id), conversationId, senderId: m.senderId, sender: sender ? userRepository.sanitizeUser(sender) : { id: m.senderId }, text: m.text, createdAt: m.createdAt, attachments: m.attachments || [], reactions: m.reactions || [], isEdited: m.isEdited || false, isDeleted: m.isDeleted || false, readBy: m.readBy || [] };
          }));
        }
      }
      return res.json({ messages });
    } catch (error) { console.error('Search messages:', error); return res.status(500).json({ message: 'Search failed.' }); }
  }
};

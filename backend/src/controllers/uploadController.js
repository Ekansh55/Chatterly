import path from 'path';
import { messageRepository } from '../repositories/messageRepository.js';
import { conversationRepository } from '../repositories/conversationRepository.js';
import { MessageModel } from '../models/Message.js';
import { ConversationModel } from '../models/Conversation.js';
import { isDatabaseConnected } from '../database/db.js';

export const uploadController = {
  async uploadMessage(req, res) {
    try {
      const { conversationId } = req.params;
      const text = String(req.body.text || '').trim();
      if (!(await conversationRepository.isMember(conversationId, req.user.id))) return res.status(403).json({ message: 'Not a conversation member.' });
      if (!req.files?.length && !text) return res.status(400).json({ message: 'Add a message or select at least one file.' });
      const attachments = (req.files || []).map((file) => ({
        originalName: file.originalname,
        filename: file.filename,
        mimeType: file.mimetype,
        size: file.size,
        url: `/uploads/${file.filename}`,
        kind: file.mimetype.startsWith('image/') ? 'image' : file.mimetype === 'application/pdf' ? 'pdf' : 'file'
      }));
      const message = await messageRepository.create({ conversationId, senderId: req.user.id, text, attachments });
      const summary = { id: message.id, text: text || (attachments.length ? `📎 ${attachments.length} attachment(s)` : ''), senderId: req.user.id, senderName: req.user.fullName || req.user.username, createdAt: message.createdAt };
      await conversationRepository.setLastMessage(conversationId, summary);
      if (isDatabaseConnected()) {
        await MessageModel.create({ _id: message.id, conversationId, senderId: req.user.id, text: message.text, attachments, createdAt: message.createdAt });
        await ConversationModel.findByIdAndUpdate(conversationId, { lastMessage: summary });
      }
      await conversationRepository.incrementUnread(conversationId, req.user.id);
      const io = req.app.get('io');
      io?.to(`conversation:${conversationId}`).emit('message:new', { message });
      const conv = await conversationRepository.findById(conversationId);
      if (conv) for (const p of conv.participants) {
        const enriched = await conversationRepository.enrichConversation(conv, p.userId);
        io?.to(`user:${p.userId}`).emit('conversation:updated', { conversation: enriched });
      }
      return res.status(201).json({ message });
    } catch (error) {
      console.error('Upload message:', error);
      return res.status(400).json({ message: error.message || 'File upload failed.' });
    }
  }
};

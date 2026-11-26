import { memoryStore } from '../storage/memoryStore.js';
import { UserModel } from '../models/User.js';
import { ConversationModel } from '../models/Conversation.js';
import { MessageModel } from '../models/Message.js';
import { TaskModel } from '../models/Task.js';

// Loads all saved data from MongoDB back into in-memory store on startup.
// This way accounts and chats survive a server restart.
export const restoreDataFromMongo = async () => {
  try {
    // --- Restore Users ---
    const users = await UserModel.find().lean();

    for (const u of users) {
      const email =
        typeof u.email === "string" ? u.email.trim().toLowerCase() : "";

      const username =
        typeof u.username === "string" ? u.username.trim().toLowerCase() : "";

      const user = {
        id: String(u._id),
        username: u.username || "",
        email: u.email || "",
        password: u.password,
        fullName: u.fullName,
        avatarUrl:
          u.avatarUrl ||
          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(
            u.fullName || u.username || "User",
          )}`,
        statusMessage: u.statusMessage || "Available to collaborate",
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      };

      memoryStore.users.set(user.id, user);

      // Index only fields that actually exist.
      if (email) {
        memoryStore.usersByEmail.set(email, user.id);
      }

      if (username) {
        memoryStore.usersByUsername.set(username, user.id);
      }

      if (!email || !username) {
        console.warn(
          `User ${user.id} is missing an email or username. Check its MongoDB document.`,
        );
      }
    }
    // --- Restore Conversations ---
    const conversations = await ConversationModel.find().lean();
    for (const c of conversations) {
      const conv = {
        id: c._id,
        type: c.type,
        name: c.name || null,
        description: c.description || null,
        createdBy: c.createdBy,
        participants: c.participants || [],
        lastMessage: c.lastMessage || null,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        // unread counts start fresh each session (that's fine)
        unreadCounts: {},
      };
      memoryStore.conversations.set(conv.id, conv);
    }

    // --- Restore Messages ---
    const messages = await MessageModel.find().lean();
    for (const m of messages) {
      const msg = {
        id: m._id,
        conversationId: m.conversationId,
        senderId: m.senderId,
        text: m.text,
        isEdited: m.isEdited || false,
        editedAt: m.editedAt || null,
        isDeleted: m.isDeleted || false,
        deletedAt: m.deletedAt || null,
        reactions: m.reactions || [],
        attachments: m.attachments || [],
        readBy: m.readBy || [],
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
      };
      memoryStore.messages.set(msg.id, msg);

      // Rebuild the conversationId -> [messageIds] index
      if (!memoryStore.messagesByConversation.has(msg.conversationId)) {
        memoryStore.messagesByConversation.set(msg.conversationId, []);
      }
      memoryStore.messagesByConversation.get(msg.conversationId).push(msg.id);
    }

    const tasks = await TaskModel.find().lean();
    for (const t of tasks) {
      const task = { id: String(t._id), conversationId: t.conversationId, title: t.title, description: t.description || '', assignedTo: t.assignedTo, assignedBy: t.assignedBy, status: t.status || 'todo', priority: t.priority || 'medium', dueDate: t.dueDate || null, createdAt: t.createdAt, updatedAt: t.updatedAt };
      memoryStore.tasks.set(task.id, task);
    }

    console.log(
      `✅ Restored from MongoDB: ${users.length} users, ${conversations.length} conversations, ${messages.length} messages, ${tasks.length} tasks`,
    );
  } catch (err) {
    console.error('⚠️  Could not restore data from MongoDB:', err.message);
  }
};

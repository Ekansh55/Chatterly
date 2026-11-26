import mongoose from 'mongoose';

const reactionSchema = new mongoose.Schema(
  {
    emoji: { type: String, required: true },
    userId: { type: String, required: true },
    username: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    _id: { type: String },
    conversationId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    text: { type: String, default: '' },
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    readBy: [
      {
        userId: { type: String, required: true },
        readAt: { type: Date, default: Date.now }
      }
    ],
    reactions: [reactionSchema],
    attachments: [{ originalName: String, filename: String, mimeType: String, size: Number, url: String, kind: String }]
  },
  { timestamps: true }
);

messageSchema.index({ text: 'text' });

export const MessageModel = mongoose.models.Message || mongoose.model('Message', messageSchema);


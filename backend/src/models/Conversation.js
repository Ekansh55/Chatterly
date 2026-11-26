import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    joinedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    _id: { type: String },
    type: { type: String, enum: ['direct', 'group'], required: true },
    name: { type: String, default: null },
    description: { type: String, default: null },
    createdBy: { type: String, required: true },
    participants: [participantSchema],
    lastMessage: {
      id: String,
      text: String,
      senderId: String,
      senderName: String,
      createdAt: Date
    }
  },
  { timestamps: true }
);

export const ConversationModel = mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);

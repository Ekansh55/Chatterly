import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserModel } from '../models/User.js';
import { ConversationModel } from '../models/Conversation.js';
import { MessageModel } from '../models/Message.js';
import { config } from '../config/index.js';

async function seed() {
  try {
    const mongoUri = config.mongoUri || 'mongodb://127.0.0.1:27017/chatterly';
    console.log(`Connecting to MongoDB at: ${mongoUri}`);
    await mongoose.connect(mongoUri);

    console.log('Connected! Clearing and inserting Chatterly documents...');

    await UserModel.deleteMany({});
    await ConversationModel.deleteMany({});
    await MessageModel.deleteMany({});

    const passwordHash = await bcrypt.hash('password123', 10);

    const users = await UserModel.insertMany([
      {
        _id: 'user-david-001',
        username: 'david',
        email: 'david@example.com',
        password: passwordHash,
        fullName: 'David Miller',
        statusMessage: 'Project Lead - Chatterly Core 🚀'
      },
      {
        _id: 'user-sophia-002',
        username: 'sophia',
        email: 'sophia@example.com',
        password: passwordHash,
        fullName: 'Sophia Patel',
        statusMessage: 'Working on UI & responsive layout ✨'
      },
      {
        _id: 'user-ryan-003',
        username: 'ryan',
        email: 'ryan@example.com',
        password: passwordHash,
        fullName: 'Ryan Cooper',
        statusMessage: 'Testing Socket.IO and REST APIs 💻'
      }
    ]);

    const group = await ConversationModel.create({
      _id: 'conv-group-dev-001',
      type: 'group',
      name: 'Dev Team Core',
      description: 'Main channel for team collaboration & project tasks',
      createdBy: 'user-david-001',
      participants: [
        { userId: 'user-david-001', role: 'admin', joinedAt: new Date() },
        { userId: 'user-sophia-002', role: 'member', joinedAt: new Date() },
        { userId: 'user-ryan-003', role: 'member', joinedAt: new Date() }
      ],
      lastMessage: {
        id: 'msg-welcome-001',
        text: 'Welcome everyone to Chatterly! Real-time messaging and collaboration are live.',
        senderId: 'user-david-001',
        senderName: 'David Miller',
        createdAt: new Date()
      }
    });

    const direct = await ConversationModel.create({
      _id: 'conv-direct-002',
      type: 'direct',
      createdBy: 'user-david-001',
      participants: [
        { userId: 'user-david-001', role: 'member', joinedAt: new Date() },
        { userId: 'user-sophia-002', role: 'member', joinedAt: new Date() }
      ],
      lastMessage: {
        id: 'msg-direct-002',
        text: 'Hey David! Socket.IO real-time delivery and typing indicators are working smoothly.',
        senderId: 'user-sophia-002',
        senderName: 'Sophia Patel',
        createdAt: new Date()
      }
    });

    await MessageModel.insertMany([
      {
        _id: 'msg-welcome-001',
        conversationId: group._id,
        senderId: 'user-david-001',
        text: 'Welcome everyone to Chatterly! Real-time messaging and collaboration are live.',
        createdAt: new Date()
      },
      {
        _id: 'msg-direct-002',
        conversationId: direct._id,
        senderId: 'user-sophia-002',
        text: 'Hey David! Socket.IO real-time delivery and typing indicators are working smoothly.',
        createdAt: new Date()
      }
    ]);

    console.log('✅ Success! MongoDB now contains:');
    console.log('   - 3 Users (David, Sophia, Ryan)');
    console.log('   - 2 Conversations (Dev Team Core, Direct Chat)');
    console.log('   - 2 Messages');

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error seeding MongoDB:', err);
    process.exit(1);
  }
}

seed();

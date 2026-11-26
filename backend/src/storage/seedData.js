import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/userRepository.js';
import { conversationRepository } from '../repositories/conversationRepository.js';
import { messageRepository } from '../repositories/messageRepository.js';
import { UserModel } from '../models/User.js';
import { ConversationModel } from '../models/Conversation.js';
import { MessageModel } from '../models/Message.js';
import { isDatabaseConnected } from '../database/db.js';

export const seedInitialData = async () => {
  try {
    const defaultPassword = await bcrypt.hash('password123', 10);

    let david = await userRepository.findByUsername('david');
    let sophia = await userRepository.findByUsername('sophia');
    let ryan = await userRepository.findByUsername('ryan');

    // If they came from restoreData, findByUsername returns full user (with password).
    // If newly created, we also re-fetch to get the password field.

    if (!david) {
      david = await userRepository.create({
        username: 'david',
        email: 'david@example.com',
        password: defaultPassword,
        fullName: 'David Miller',
        statusMessage: 'Project Lead - Chatterly Core 🚀'
      });
      // get the full object (with password) from the store
      david = await userRepository.findByEmail('david@example.com');
    }

    if (!sophia) {
      sophia = await userRepository.create({
        username: 'sophia',
        email: 'sophia@example.com',
        password: defaultPassword,
        fullName: 'Sophia Patel',
        statusMessage: 'Working on UI & responsive layout ✨'
      });
      sophia = await userRepository.findByEmail('sophia@example.com');
    }

    if (!ryan) {
      ryan = await userRepository.create({
        username: 'ryan',
        email: 'ryan@example.com',
        password: defaultPassword,
        fullName: 'Ryan Cooper',
        statusMessage: 'Testing Socket.IO and REST APIs 💻'
      });
      ryan = await userRepository.findByEmail('ryan@example.com');
    }

    // Create demo group if not exists
    const userConversations = await conversationRepository.findByUserId(david.id);
    let projectGroup = userConversations.find((c) => c.type === 'group');

    if (!projectGroup) {
      projectGroup = await conversationRepository.createGroup({
        name: 'Dev Team Core',
        description: 'Main channel for team collaboration & project tasks',
        createdById: david.id,
        participantIds: [sophia.id, ryan.id]
      });

      const welcomeMsg = await messageRepository.create({
        conversationId: projectGroup.id,
        senderId: david.id,
        text: 'Welcome everyone to Chatterly! Real-time messaging and collaboration are live.'
      });

      await conversationRepository.setLastMessage(projectGroup.id, {
        id: welcomeMsg.id,
        text: welcomeMsg.text,
        senderId: david.id,
        senderName: david.fullName,
        createdAt: welcomeMsg.createdAt
      });
    }

    // Create 1-to-1 conversation if not exists
    let directConv = await conversationRepository.findDirect(david.id, sophia.id);
    if (!directConv) {
      directConv = await conversationRepository.createDirect(david.id, sophia.id);
      const directMsg = await messageRepository.create({
        conversationId: directConv.id,
        senderId: sophia.id,
        text: 'Hey David! Socket.IO real-time delivery and typing indicators are working smoothly.'
      });

      await conversationRepository.setLastMessage(directConv.id, {
        id: directMsg.id,
        text: directMsg.text,
        senderId: sophia.id,
        senderName: sophia.fullName,
        createdAt: directMsg.createdAt
      });
    }

    // Persist to MongoDB collections if connected
    if (isDatabaseConnected()) {
      try {
        const userCount = await UserModel.countDocuments();
        if (userCount === 0) {
          await UserModel.insertMany([
            { _id: david.id, username: david.username, email: david.email, password: david.password, fullName: david.fullName, statusMessage: david.statusMessage },
            { _id: sophia.id, username: sophia.username, email: sophia.email, password: sophia.password, fullName: sophia.fullName, statusMessage: sophia.statusMessage },
            { _id: ryan.id, username: ryan.username, email: ryan.email, password: ryan.password, fullName: ryan.fullName, statusMessage: ryan.statusMessage }
          ]);
        }

        const convCount = await ConversationModel.countDocuments();
        if (convCount === 0 && projectGroup && directConv) {
          await ConversationModel.insertMany([
            {
              _id: projectGroup.id,
              type: 'group',
              name: projectGroup.name,
              description: projectGroup.description,
              createdBy: david.id,
              participants: projectGroup.participants,
              lastMessage: projectGroup.lastMessage
            },
            {
              _id: directConv.id,
              type: 'direct',
              createdBy: david.id,
              participants: directConv.participants,
              lastMessage: directConv.lastMessage
            }
          ]);
        }

        const msgCount = await MessageModel.countDocuments();
        if (msgCount === 0 && projectGroup && directConv) {
          await MessageModel.insertMany([
            {
              _id: 'seed-msg-1',
              conversationId: projectGroup.id,
              senderId: david.id,
              text: 'Welcome everyone to Chatterly! Real-time messaging and collaboration are live.',
              createdAt: new Date()
            },
            {
              _id: 'seed-msg-2',
              conversationId: directConv.id,
              senderId: sophia.id,
              text: 'Hey David! Socket.IO real-time delivery and typing indicators are working smoothly.',
              createdAt: new Date()
            }
          ]);
        }

        console.log('🍃 MongoDB collections populated: users, conversations, messages');
      } catch (dbErr) {
        console.error('MongoDB seed error:', dbErr.message);
      }
    }

    console.log('✅ Chatterly demo seed data initialized:');
    console.log('   - david@example.com / password123');
    console.log('   - sophia@example.com / password123');
    console.log('   - ryan@example.com / password123');
  } catch (err) {
    console.error('Error seeding demo data:', err);
  }
};

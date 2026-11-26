import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import { config } from './config/index.js';
import { connectDatabase } from './database/db.js';
import { restoreDataFromMongo } from './database/restoreData.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import path from 'path';
import { registerSocketHandlers } from './sockets/socketHandler.js';
import { seedInitialData } from './storage/seedData.js';

const app = express();
const server = http.createServer(app);

// Configure Socket.IO
const io = new SocketIOServer(server, {
  cors: {
    origin: [config.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

// Middleware
app.use(
  cors({
    origin: [config.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true
  })
);
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(path.resolve('uploads'), { fallthrough: false, maxAge: '7d' }));

// Store io reference in app for route controllers
app.set('io', io);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/tasks', taskRoutes);

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({ message: 'An unexpected internal error occurred' });
});

// Register Socket.IO handlers
registerSocketHandlers(io);

// Start server and initialize database & demo data
server.listen(config.port, async () => {
  console.log(`🚀 Chatterly Backend running on port ${config.port}`);
  await connectDatabase();
  await restoreDataFromMongo();  // Load saved users/chats from MongoDB into memory
  await seedInitialData();       // Add demo users only if they don't already exist
});

export { app, server, io };

import mongoose from 'mongoose';
import { config } from '../config/index.js';

let isMongoConnected = false;

export const connectDatabase = async () => {
  const mongoUri = config.mongoUri || 'mongodb://127.0.0.1:27017/chatterly';
  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 2500
    });
    console.log("Connected database:", mongoose.connection.name);
    isMongoConnected = true;
    console.log(`🍃 Connected to MongoDB: chatterly database (${mongoUri})`);
  } catch (err) {
    isMongoConnected = false;
    console.log(`ℹ️ MongoDB connection not active (${err.message}). Active in fallback mode.`);
  }
};

export const isDatabaseConnected = () => isMongoConnected;

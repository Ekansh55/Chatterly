import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    _id: { type: String },
    username: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    fullName: { type: String, required: true, trim: true },
    avatarUrl: { type: String },
    statusMessage: { type: String, default: 'Hey there! I am using Chatterly.' }
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);

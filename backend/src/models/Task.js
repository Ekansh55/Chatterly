import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  _id: { type: String },
  conversationId: { type: String, required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 140 },
  description: { type: String, default: '', maxlength: 2000 },
  assignedTo: { type: String, required: true },
  assignedBy: { type: String, required: true },
  status: { type: String, enum: ['todo', 'in-progress', 'done'], default: 'todo' },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  dueDate: { type: Date, default: null }
}, { timestamps: true });

taskSchema.index({ conversationId: 1, title: 'text', description: 'text' });
export const TaskModel = mongoose.models.Task || mongoose.model('Task', taskSchema);

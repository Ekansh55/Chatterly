import { memoryStore } from '../storage/memoryStore.js';
import { conversationRepository } from '../repositories/conversationRepository.js';
import { TaskModel } from '../models/Task.js';
import { isDatabaseConnected } from '../database/db.js';

const serialize = (task) => ({ ...task, id: task.id || task._id?.toString() });
const canManage = (conversation, userId) => {
  const member = conversation?.participants?.find((p) => p.userId === userId);
  return member && (member.role === 'admin' || conversation.createdBy === userId);
};

export const taskController = {
  async list(req, res) {
    const { conversationId } = req.query;
    if (!conversationId) return res.status(400).json({ message: 'conversationId is required.' });
    if (!(await conversationRepository.isMember(conversationId, req.user.id))) return res.status(403).json({ message: 'Not a conversation member.' });
    const tasks = [...memoryStore.tasks.values()].filter((t) => t.conversationId === conversationId).sort((a, b) => new Date(a.dueDate || '2999-01-01') - new Date(b.dueDate || '2999-01-01'));
    return res.json({ tasks });
  },

  async create(req, res) {
    try {
      const { conversationId, title, description = '', assignedTo, priority = 'medium', dueDate = null } = req.body;
      if (!conversationId || !title?.trim() || !assignedTo) return res.status(400).json({ message: 'Conversation, title and assignee are required.' });
      const conversation = await conversationRepository.findById(conversationId);
      if (!conversation || !conversation.participants.some((p) => p.userId === req.user.id)) return res.status(403).json({ message: 'Not a conversation member.' });
      if (!conversation.participants.some((p) => p.userId === assignedTo)) return res.status(400).json({ message: 'Assignee must be a conversation member.' });
      const task = { id: memoryStore.generateId(), conversationId, title: title.trim(), description: description.trim(), assignedTo, assignedBy: req.user.id, status: 'todo', priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium', dueDate: dueDate ? new Date(dueDate) : null, createdAt: new Date(), updatedAt: new Date() };
      memoryStore.tasks.set(task.id, task);
      if (isDatabaseConnected()) await TaskModel.create({ ...task, _id: task.id });
      req.app.get('io')?.to(`conversation:${conversationId}`).emit('task:created', { task });
      return res.status(201).json({ task });
    } catch (error) { console.error('Create task:', error); return res.status(500).json({ message: 'Could not create task.' }); }
  },

  async update(req, res) {
    try {
      const task = memoryStore.tasks.get(req.params.id);
      if (!task) return res.status(404).json({ message: 'Task not found.' });
      const conversation = await conversationRepository.findById(task.conversationId);
      const isMember = conversation?.participants?.some((p) => p.userId === req.user.id);
      const isAssignee = task.assignedTo === req.user.id;
      const isManager = canManage(conversation, req.user.id) || task.assignedBy === req.user.id;
      if (!isMember || (!isManager && !isAssignee)) return res.status(403).json({ message: 'You do not have permission to update this task.' });
      if (!isManager && Object.keys(req.body).some((key) => key !== 'status')) return res.status(403).json({ message: 'Assignees can only update task status.' });
      const allowed = ['title', 'description', 'status', 'priority', 'dueDate', 'assignedTo'];
      for (const key of allowed) if (req.body[key] !== undefined) task[key] = key === 'title' || key === 'description' ? String(req.body[key]).trim() : req.body[key];
      if (req.body.assignedTo && !conversation.participants.some((p) => p.userId === req.body.assignedTo)) return res.status(400).json({ message: 'Assignee must be a conversation member.' });
      if (task.title.length < 1 || task.title.length > 140) return res.status(400).json({ message: 'Task title must be 1–140 characters.' });
      if (!['todo', 'in-progress', 'done'].includes(task.status) || !['low', 'medium', 'high'].includes(task.priority)) return res.status(400).json({ message: 'Invalid task status or priority.' });
      task.updatedAt = new Date();
      if (isDatabaseConnected()) await TaskModel.findByIdAndUpdate(task.id, { ...task });
      req.app.get('io')?.to(`conversation:${task.conversationId}`).emit('task:updated', { task });
      return res.json({ task });
    } catch (error) { console.error('Update task:', error); return res.status(500).json({ message: 'Could not update task.' }); }
  },

  async remove(req, res) {
    try {
      const task = memoryStore.tasks.get(req.params.id);
      if (!task) return res.status(404).json({ message: 'Task not found.' });
      const conversation = await conversationRepository.findById(task.conversationId);
      if (!canManage(conversation, req.user.id) && task.assignedBy !== req.user.id) return res.status(403).json({ message: 'Only the task creator or workspace admin can delete this task.' });
      memoryStore.tasks.delete(task.id);
      if (isDatabaseConnected()) await TaskModel.findByIdAndDelete(task.id);
      req.app.get('io')?.to(`conversation:${task.conversationId}`).emit('task:deleted', { taskId: task.id, conversationId: task.conversationId });
      return res.json({ message: 'Task deleted.' });
    } catch (error) { console.error('Delete task:', error); return res.status(500).json({ message: 'Could not delete task.' }); }
  }
};

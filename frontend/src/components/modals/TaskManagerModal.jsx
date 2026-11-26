import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

export const TaskManagerModal = ({ onClose }) => {
  const { conversations, activeConversationId } = useChat();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [conversationId, setConversationId] = useState(activeConversationId || conversations[0]?.id || '');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', assignedTo: user?.id || '', priority: 'medium', dueDate: '' });

  const conversation = useMemo(() => conversations.find((item) => item.id === conversationId), [conversations, conversationId]);

  const loadTasks = async () => {
    if (!conversationId) return;
    setLoading(true); setError('');
    try { const data = await api.get(`/api/tasks?conversationId=${encodeURIComponent(conversationId)}`); setTasks(data.tasks || []); }
    catch (err) { setError(err.message || 'Could not load tasks.'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (!conversationId && conversations.length) setConversationId(activeConversationId || conversations[0].id);
  }, [conversations, conversationId, activeConversationId]);
  useEffect(() => { loadTasks(); }, [conversationId]);
  useEffect(() => {
    if (!socket) return;
    const refresh = ({ task }) => { if (task?.conversationId === conversationId) loadTasks(); };
    const remove = ({ conversationId: changedConversationId }) => { if (changedConversationId === conversationId) loadTasks(); };
    socket.on('task:created', refresh);
    socket.on('task:updated', refresh);
    socket.on('task:deleted', remove);
    return () => { socket.off('task:created', refresh); socket.off('task:updated', refresh); socket.off('task:deleted', remove); };
  }, [socket, conversationId]);

  const createTask = async (event) => {
    event.preventDefault(); setError('');
    try {
      await api.post('/api/tasks', { ...form, conversationId, dueDate: form.dueDate || null });
      setForm({ title: '', description: '', assignedTo: user?.id || '', priority: 'medium', dueDate: '' });
      setShowForm(false); await loadTasks();
    } catch (err) { setError(err.message || 'Could not create task.'); }
  };

  const updateTask = async (task, patch) => {
    try { const data = await api.put(`/api/tasks/${task.id}`, patch); setTasks((prev) => prev.map((item) => item.id === task.id ? data.task : item)); }
    catch (err) { setError(err.message || 'Could not update task.'); }
  };

  const deleteTask = async (task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    try { await api.delete(`/api/tasks/${task.id}`); setTasks((prev) => prev.filter((item) => item.id !== task.id)); }
    catch (err) { setError(err.message || 'Could not delete task.'); }
  };

  const members = conversation?.participants || [];
  const nameFor = (id) => { const member = members.find((item) => (item.id || item.userId) === id); return member?.fullName || member?.username || (id === user?.id ? 'You' : 'Team member'); };

  return <div className="modal-backdrop task-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="task-modal modal-content modal-lg">
      <header className="modal-header"><div><span className="task-eyebrow">TEAM PRODUCTIVITY</span><h3>Task board</h3></div><button className="btn-close" onClick={onClose}>×</button></header>
      <div className="task-modal-toolbar">
        <select value={conversationId} onChange={(e) => setConversationId(e.target.value)} aria-label="Choose conversation">
          {conversations.map((conv) => <option value={conv.id} key={conv.id}>{conv.displayName || conv.name || 'Conversation'}</option>)}
        </select>
        <button className="btn-primary task-create-btn" onClick={() => setShowForm((v) => !v)} disabled={!conversationId}>＋ New task</button>
      </div>
      {error && <div className="task-error">{error}</div>}
      {showForm && <form className="task-create-form" onSubmit={createTask}>
        <input required maxLength={140} placeholder="What needs to get done?" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}/>
        <textarea placeholder="Add a short description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}/>
        <div className="task-form-grid">
          <label>Assign to<select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>{members.map((m) => <option key={m.id || m.userId} value={m.id || m.userId}>{m.fullName || m.username || 'Member'}</option>)}</select></label>
          <label>Priority<select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <label>Due date<input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })}/></label>
        </div>
        <div className="task-form-actions"><button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="btn-primary">Create task</button></div>
      </form>}
      <div className="task-list-heading"><strong>{tasks.length} tasks</strong><span>Move tasks as work progresses</span></div>
      {loading ? <div className="task-empty">Loading tasks…</div> : !conversationId ? <div className="task-empty">Create or select a conversation to manage its tasks.</div> : tasks.length === 0 ? <div className="task-empty"><span>✦</span><strong>Your team board is clear</strong><small>Create the first task and assign it to a teammate.</small></div> : <div className="task-list">
        {tasks.map((task) => <article className="task-card" key={task.id}>
          <div className="task-card-main"><span className={`task-priority priority-${task.priority}`}>{task.priority}</span><strong>{task.title}</strong>{task.description && <p>{task.description}</p>}<small>Assigned to {nameFor(task.assignedTo)}{task.dueDate ? ` · Due ${new Date(task.dueDate).toLocaleDateString()}` : ''}</small></div>
          <div className="task-card-actions"><select value={task.status} onChange={(e) => updateTask(task, { status: e.target.value })} aria-label="Task status"><option value="todo">To do</option><option value="in-progress">In progress</option><option value="done">Done</option></select><button className="task-delete" onClick={() => deleteTask(task)} title="Delete task">×</button></div>
        </article>)}
      </div>}
      <footer className="task-modal-footer">Members can update tasks assigned to them. Conversation admins and task creators can manage or delete tasks.</footer>
    </section>
  </div>;
};

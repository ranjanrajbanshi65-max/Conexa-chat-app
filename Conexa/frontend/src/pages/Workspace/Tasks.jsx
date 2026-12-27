import React, { useState, useEffect } from 'react';
import { Plus, X, Search, Bell, Sparkles, Check, MoreVertical, Edit3, Trash2, Archive, Calendar, BarChart2 } from 'lucide-react';

const initialTasks = [
  { id: 1, title: 'Finish authentication API', description: 'Complete JWT authentication flow.', status: 'open', priority: 'High', archived: false, dueDate: '2026-10-15', progress: 75 },
  { id: 2, title: 'Design mobile navigation', description: 'Improve mobile communication UI.', status: 'done', priority: 'Medium', archived: false, dueDate: '2026-10-10', progress: 100 },
  { id: 3, title: 'Connect Socket.IO', description: 'Implement real-time messaging.', status: 'open', priority: 'High', archived: false, dueDate: '2026-10-20', progress: 30 }
];

export default function Tasks() {
  const [tasks, setTasks] = useState(() => {
    const saved = localStorage.getItem('conexa_tasks');
    return saved ? JSON.parse(saved) : initialTasks;
  });

  const [filter, setFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskProgress, setTaskProgress] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [activeMenuId, setActiveMenuId] = useState(null);

  useEffect(() => {
    localStorage.setItem('conexa_tasks', JSON.stringify(tasks));
  }, [tasks]);

  const handleSaveTask = (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    if (editingId) {
      setTasks(tasks.map(t => t.id === editingId ? { 
        ...t, 
        title: taskTitle, 
        description: taskDesc, 
        priority: taskPriority, 
        dueDate: taskDueDate, 
        progress: Number(taskProgress) 
      } : t));
      setEditingId(null);
    } else {
      const newTask = {
        id: Date.now(),
        title: taskTitle,
        description: taskDesc || 'No additional details provided.',
        status: Number(taskProgress) === 100 ? 'done' : 'open',
        priority: taskPriority,
        archived: false,
        dueDate: taskDueDate || new Date().toISOString().split('T')[0],
        progress: Number(taskProgress)
      };
      setTasks([newTask, ...tasks]);
    }

    setTaskTitle('');
    setTaskDesc('');
    setTaskPriority('Medium');
    setTaskDueDate('');
    setTaskProgress(0);
    setIsModalOpen(false);
  };

  const handleEdit = (task) => {
    setEditingId(task.id);
    setTaskTitle(task.title);
    setTaskDesc(task.description);
    setTaskPriority(task.priority);
    setTaskDueDate(task.dueDate || '');
    setTaskProgress(task.progress || 0);
    setIsModalOpen(true);
    setActiveMenuId(null);
  };

  const handleDelete = (id) => {
    setTasks(tasks.filter(t => t.id !== id));
    setActiveMenuId(null);
  };

  const handleArchive = (id) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, archived: !t.archived } : t));
    setActiveMenuId(null);
  };

  const toggleComplete = (id) => {
    setTasks(tasks.map(t => {
      if (t.id === id) {
        const newStatus = t.status === 'done' ? 'open' : 'done';
        return { ...t, status: newStatus, progress: newStatus === 'done' ? 100 : t.progress };
      }
      return t;
    }));
  };

  const shareTask = (task, platform) => {
    const text = `Check out this task on Conexa: *${task.title}* - ${task.description} [Due: ${task.dueDate}, Progress: ${task.progress}%]`;
    let url = '';

    if (platform === 'whatsapp') {
      url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    } else if (platform === 'facebook') {
      url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}&quote=${encodeURIComponent(text)}`;
    } else if (platform === 'email') {
      url = `mailto:?subject=${encodeURIComponent('Task: ' + task.title)}&body=${encodeURIComponent(text)}`;
    }

    window.open(url, '_blank');
    setActiveMenuId(null);
  };

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          task.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (filter === 'Open') return matchesSearch && task.status === 'open' && !task.archived;
    if (filter === 'Done') return matchesSearch && task.status === 'done' && !task.archived;
    if (filter === 'Archived') return matchesSearch && task.archived;
    return matchesSearch && !task.archived;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex w-full">
      <main className="flex-1 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex justify-between items-center">
          <div className="flex items-center gap-3 w-96">
            <Search size={18} className="text-slate-400" />
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-sm bg-transparent border-none focus:outline-none text-slate-700 placeholder-slate-400"
            />
          </div>
          <div className="flex items-center gap-4">
            <button className="flex items-center gap-2 text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100">
              <Sparkles size={14} /> Conexa AI
            </button>
            <Bell size={18} className="text-slate-500 cursor-pointer" />
            <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
              DO
            </div>
          </div>
        </header>

        <div className="p-8 max-w-7xl w-full mx-auto">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Tasks & Milestones</h1>
              <p className="text-sm text-slate-500">Track deadlines, progress and deliverables.</p>
            </div>
            <button
              onClick={() => { 
                setEditingId(null); 
                setTaskTitle(''); 
                setTaskDesc(''); 
                setTaskDueDate(''); 
                setTaskProgress(0); 
                setIsModalOpen(true); 
              }}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-5 py-2.5 rounded-xl transition flex items-center gap-2 shadow-lg shadow-indigo-600/20 text-sm"
            >
              <Plus size={18} /> + New Task
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm mb-6 flex justify-between items-center">
            <div className="flex items-center gap-3 w-full max-w-md">
              <Search size={16} className="text-slate-400" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-sm bg-transparent border-none focus:outline-none text-slate-700 placeholder-slate-400"
              />
            </div>
            <div className="flex gap-2">
              {['All', 'Open', 'Done', 'Archived'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilter(tab)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition ${filter === tab ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredTasks.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-400 text-sm">
                No tasks found. Create one to get started!
              </div>
            ) : (
              filteredTasks.map((task) => {
                const isDone = task.status === 'done';
                return (
                  <div key={task.id} className={`bg-white border rounded-2xl p-5 flex flex-col gap-3 shadow-sm transition ${isDone ? 'border-emerald-200 bg-emerald-50/10' : 'border-slate-200'}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => toggleComplete(task.id)}
                          className={`w-6 h-6 rounded-lg border flex items-center justify-center transition ${isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 hover:border-indigo-500'}`}
                        >
                          {isDone && <Check size={14} />}
                        </button>
                        <div>
                          <h4 className={`font-semibold text-sm ${isDone ? 'line-through text-slate-400' : 'text-slate-800'}`}>{task.title}</h4>
                          <p className="text-xs text-slate-400">{task.description}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 relative">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-slate-100 px-3 py-1 rounded-lg">
                          <Calendar size={14} className="text-slate-400" />
                          <span>{task.dueDate || 'No Due Date'}</span>
                        </div>

                        <span className={`text-[11px] font-semibold px-3 py-1 rounded-full uppercase tracking-wider ${task.priority === 'High' ? 'bg-rose-50 text-rose-600 border border-rose-100' : task.priority === 'Medium' ? 'bg-amber-50 text-amber-600 border border-amber-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                          {task.priority}
                        </span>

                        <button
                          onClick={() => setActiveMenuId(activeMenuId === task.id ? null : task.id)}
                          className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition"
                        >
                          <MoreVertical size={16} />
                        </button>

                        {activeMenuId === task.id && (
                          <div className="absolute right-0 top-12 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl z-20 py-2">
                            <button
                              onClick={() => handleEdit(task)}
                              className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-medium"
                            >
                              <Edit3 size={14} className="text-indigo-600" /> Edit Task
                            </button>
                            <button
                              onClick={() => handleArchive(task.id)}
                              className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-medium"
                            >
                              <Archive size={14} className="text-amber-600" /> {task.archived ? 'Unarchive' : 'Archive'}
                            </button>
                            <button
                              onClick={() => handleDelete(task.id)}
                              className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-medium border-b border-slate-100 mb-1"
                            >
                              <Trash2 size={14} /> Delete Task
                            </button>
                            <div className="px-4 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-wider">Share via</div>
                            <button
                              onClick={() => shareTask(task, 'whatsapp')}
                              className="w-full text-left px-4 py-2 text-xs text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 font-medium"
                            >
                              💬 WhatsApp
                            </button>
                            <button
                              onClick={() => shareTask(task, 'facebook')}
                              className="w-full text-left px-4 py-2 text-xs text-blue-600 hover:bg-blue-50 flex items-center gap-2 font-medium"
                            >
                              📘 Facebook
                            </button>
                            <button
                              onClick={() => shareTask(task, 'email')}
                              className="w-full text-left px-4 py-2 text-xs text-slate-600 hover:bg-slate-50 flex items-center gap-2 font-medium"
                            >
                              ✉️ Email
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                      <BarChart2 size={14} className="text-slate-400" />
                      <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-300 ${task.progress === 100 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
                          style={{ width: `${task.progress}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-600 w-10 text-right">{task.progress}%</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-slate-100">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 p-1"
            >
              <X size={20} />
            </button>
            <h2 className="text-xl font-bold text-slate-900 mb-1">{editingId ? 'Edit Task' : 'Create New Task'}</h2>
            <p className="text-sm text-slate-500 mb-6">Set up your goal, due date and progress.</p>
            
            <form onSubmit={handleSaveTask} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Task Title</label>
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g. Design Landing Page"
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-slate-800 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Description</label>
                <input
                  type="text"
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="Add details about this task"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-slate-800 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Due Date</label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-slate-800 text-sm focus:outline-none focus:border-indigo-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-slate-800 text-sm focus:outline-none focus:border-indigo-500 bg-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Progress ({taskProgress}%)</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={taskProgress}
                  onChange={(e) => setTaskProgress(e.target.value)}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>
              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2.5 rounded-xl transition text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded-xl transition shadow-lg shadow-indigo-600/20 text-sm"
                >
                  {editingId ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare, CheckSquare, Users, Send, Plus } from 'lucide-react';

export default function WorkspaceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('chat');
  const [messages, setMessages] = useState([
    { sender: 'System', text: 'Welcome to the workspace! Start collaborating below.', time: '12:00 PM' }
  ]);
  const [inputMessage, setInputMessage] = useState('');

  const [tasks, setTasks] = useState([
    { id: 1, title: 'Setup database schema', completed: false },
    { id: 2, title: 'Design user authentication', completed: true }
  ]);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;
    setMessages([...messages, { sender: 'You', text: inputMessage, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    setInputMessage('');
  };

  const handleAddTask = (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setTasks([...tasks, { id: Date.now(), title: newTaskTitle, completed: false }]);
    setNewTaskTitle('');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/workspace')}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition flex items-center gap-2 text-sm font-medium"
          >
            <ArrowLeft size={18} /> Back to Workspaces
          </button>
          <div className="h-6 w-px bg-slate-200" />
          <h1 className="font-bold text-lg text-slate-900">Workspace Station #{id}</h1>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('chat')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${activeTab === 'chat' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <MessageSquare size={16} /> Chat
          </button>
          <button
            onClick={() => setActiveTab('tasks')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${activeTab === 'tasks' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <CheckSquare size={16} /> Tasks
          </button>
          <button
            onClick={() => setActiveTab('members')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${activeTab === 'members' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <Users size={16} /> Members
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-8 flex flex-col">
        {activeTab === 'chat' && (
          <div className="bg-white border border-slate-200 rounded-2xl flex-1 flex flex-col h-[600px] shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50">
              <h3 className="font-bold text-slate-800">Workspace Live Chat</h3>
              <p className="text-xs text-slate-500">Communicate with your team instantly.</p>
            </div>
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              {messages.map((msg, index) => (
                <div key={index} className={`flex flex-col ${msg.sender === 'You' ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-slate-600">{msg.sender}</span>
                    <span className="text-[10px] text-slate-400">{msg.time}</span>
                  </div>
                  <div className={`px-4 py-2.5 rounded-2xl max-w-md text-sm ${msg.sender === 'You' ? 'bg-indigo-600 text-white rounded-br-none shadow-sm' : 'bg-slate-100 text-slate-800 rounded-bl-none'}`}>
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-100 bg-slate-50/50 flex gap-3">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 bg-white"
              />
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 rounded-xl transition flex items-center justify-center shadow-lg shadow-indigo-600/20"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        )}

        {activeTab === 'tasks' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-1">Workspace Tasks</h3>
            <p className="text-xs text-slate-500 mb-6">Track and complete project goals.</p>
            
            <form onSubmit={handleAddTask} className="flex gap-3 mb-6">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a new task..."
                className="flex-1 border border-slate-200 rounded-xl px-4 py-2 text-sm text-slate-800 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition flex items-center gap-1 shadow-md shadow-indigo-600/20"
              >
                <Plus size={16} /> Add Task
              </button>
            </form>

            <div className="space-y-3">
              {tasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => setTasks(tasks.map(t => t.id === task.id ? { ...t, completed: !t.completed } : t))}
                      className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                    />
                    <span className={`text-sm ${task.completed ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}`}>{task.title}</span>
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full ${task.completed ? 'bg-emerald-50 text-emerald-600 font-medium' : 'bg-amber-50 text-amber-600 font-medium'}`}>
                    {task.completed ? 'Completed' : 'In Progress'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-1">Workspace Members</h3>
            <p className="text-xs text-slate-500 mb-6">People collaborating in this station.</p>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-sm">DO</div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-800">Ranjan (You)</h4>
                    <p className="text-xs text-slate-400">Admin / Creator</p>
                  </div>
                </div>
                <span className="text-xs bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full font-medium">Online</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
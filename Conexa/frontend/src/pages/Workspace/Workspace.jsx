import React, { useState, useEffect } from 'react';
import { Plus, X, Users, CheckSquare, Search, Bell, Sparkles, FolderKanban, ArrowLeft, Send, MessageSquare, Trash2 } from 'lucide-react';

const initialWorkspaces = [
  { id: 1, name: 'Conexa Development', description: 'Product development workspace', members: 12, tasks: 18 },
  { id: 2, name: 'CodeWing Solution', description: 'Client and project workspace', members: 8, tasks: 11 },
  { id: 3, name: 'Personal', description: 'Personal projects and notes', members: 1, tasks: 5 }
];

export default function Workspace() {
  const [workspaces, setWorkspaces] = useState(() => {
    const saved = localStorage.getItem('conexa_workstations');
    return saved ? JSON.parse(saved) : initialWorkspaces;
  });

  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [activeTab, setActiveTab] = useState('chat');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('');
  const [description, setDescription] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [messages, setMessages] = useState([
    { sender: 'System', text: 'Welcome to the workspace station! Start collaborating below.', time: '12:00 PM' }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [tasks, setTasks] = useState([
    { id: 1, title: 'Setup database schema', completed: false },
    { id: 2, title: 'Design user authentication', completed: true }
  ]);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  useEffect(() => {
    localStorage.setItem('conexa_workstations', JSON.stringify(workspaces));
  }, [workspaces]);

  const handleCreateWorkspace = (e) => {
    e.preventDefault();
    if (!workspaceName.trim()) return;

    const newWs = {
      id: Date.now(),
      name: workspaceName,
      description: description || 'New collaborative workspace',
      members: 1,
      tasks: 0
    };

    setWorkspaces([newWs, ...workspaces]);
    setWorkspaceName('');
    setDescription('');
    setIsModalOpen(false);
  };

  const handleDeleteWorkspace = (id, e) => {
    e.stopPropagation();
    setWorkspaces(workspaces.filter(ws => ws.id !== id));
  };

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

  const filteredWorkspaces = workspaces.filter(ws => 
    ws.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ws.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (activeWorkspace) {
    return (
      <div className="h-screen bg-slate-50 flex flex-col w-full overflow-hidden">
        <header className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setActiveWorkspace(null)}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition flex items-center gap-2 text-sm font-medium"
            >
              <ArrowLeft size={18} /> Back to Workspaces
            </button>
            <div className="h-6 w-px bg-slate-200" />
            <h1 className="font-bold text-lg text-slate-900">{activeWorkspace.name}</h1>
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

        <main className="flex-1 max-w-5xl w-full mx-auto p-6 flex flex-col overflow-hidden">
          {activeTab === 'chat' && (
            <div className="bg-white border border-slate-200 rounded-2xl flex-1 flex flex-col shadow-sm overflow-hidden h-full">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 shrink-0">
                <h3 className="font-bold text-slate-800 text-sm">Workspace Live Chat</h3>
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
              <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-100 bg-slate-50/50 flex gap-3 shrink-0">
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
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-y-auto">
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
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-y-auto">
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

  return (
    <div className="min-h-screen bg-slate-50 flex w-full">
      <main className="flex-1 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex justify-between items-center">
          <div className="flex items-center gap-3 w-96">
            <Search size={18} className="text-slate-400" />
            <input
              type="text"
              placeholder="Search workspaces..."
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
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Workspace</h1>
              <p className="text-sm text-slate-500">Organize teams, projects, files and tasks.</p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-5 py-2.5 rounded-xl transition flex items-center gap-2 shadow-lg shadow-indigo-600/20 text-sm"
            >
              <Plus size={18} /> + New Workspace
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredWorkspaces.length === 0 ? (
              <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-400 text-sm">
                No workspaces found. Create one to get started!
              </div>
            ) : (
              filteredWorkspaces.map((ws) => (
                <div key={ws.id} className="bg-white border border-slate-200/80 p-6 rounded-2xl shadow-sm hover:shadow-md transition flex flex-col justify-between relative group">
                  <button
                    onClick={(e) => handleDeleteWorkspace(ws.id, e)}
                    className="absolute top-4 right-4 p-2 bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition opacity-0 group-hover:opacity-100"
                    title="Delete Workspace"
                  >
                    <Trash2 size={16} />
                  </button>

                  <div>
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                      <FolderKanban size={20} />
                    </div>
                    <h3 className="font-bold text-lg text-slate-800 mb-1">{ws.name}</h3>
                    <p className="text-sm text-slate-500 mb-6">{ws.description}</p>
                  </div>

                  <div>
                    <div className="flex justify-between text-sm text-slate-600 mb-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <div>
                        <span className="block text-[11px] font-medium text-slate-400 uppercase tracking-wider">Members</span>
                        <span className="font-bold text-slate-800 text-base">{ws.members}</span>
                      </div>
                      <div>
                        <span className="block text-[11px] font-medium text-slate-400 uppercase tracking-wider">Tasks</span>
                        <span className="font-bold text-slate-800 text-base">{ws.tasks}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => setActiveWorkspace(ws)}
                      className="w-full bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-700 font-medium py-2.5 rounded-xl transition text-center text-sm block"
                    >
                      Open Workspace &gt;
                    </button>
                  </div>
                </div>
              ))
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
            <h2 className="text-xl font-bold text-slate-900 mb-1">Create New Workspace</h2>
            <p className="text-sm text-slate-500 mb-4">Set up a dedicated station for your team or tasks.</p>
            
            <form onSubmit={handleCreateWorkspace} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Workspace Name</label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="e.g. Marketing Team"
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2 text-slate-800 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description of the workspace"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2 text-slate-800 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2 rounded-xl transition text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2 rounded-xl transition shadow-lg shadow-indigo-600/20 text-sm"
                >
                  Create Station
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
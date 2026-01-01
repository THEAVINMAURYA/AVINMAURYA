
import React, { useState, useMemo } from 'react';
import { AppData, Task } from '../types';
import Modal from '../components/Modal';

interface TaskPageProps {
  data: AppData;
  onSave: (newData: AppData) => void;
  showToast: (msg: string) => void;
  search: string;
}

const TaskPage: React.FC<TaskPageProps> = ({ data, onSave, showToast, search }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Partial<Task> | null>(null);
  
  // New Filters
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'low' | 'medium' | 'high'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const filteredTasks = useMemo(() => {
    return (data.tasks || [])
      .filter(t => t.content.toLowerCase().includes(search.toLowerCase()))
      .filter(t => priorityFilter === 'all' || t.priority === priorityFilter)
      .filter(t => {
        if (statusFilter === 'all') return true;
        return statusFilter === 'completed' ? t.completed : !t.completed;
      })
      .sort((a, b) => {
        if (a.completed === b.completed) return b.dueDate.localeCompare(a.dueDate);
        return a.completed ? 1 : -1;
      });
  }, [data.tasks, search, priorityFilter, statusFilter]);

  const toggleTask = (id: string) => {
    const newTasks = data.tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
    onSave({ ...data, tasks: newTasks });
    showToast('Task Status Updated');
  };

  const deleteTask = (id: string) => {
    if (confirm('Delete this task?')) {
      const newTasks = data.tasks.filter(t => t.id !== id);
      onSave({ ...data, tasks: newTasks });
      showToast('Task Removed');
    }
  };

  const handleSave = () => {
    if (!editingTask?.content) return;
    const task: Task = {
      id: editingTask.id || Date.now().toString(),
      content: editingTask.content,
      dueDate: editingTask.dueDate || new Date().toISOString().split('T')[0],
      priority: editingTask.priority || 'medium',
      completed: editingTask.completed || false
    };

    let newTasks = [...data.tasks];
    const idx = newTasks.findIndex(t => t.id === task.id);
    if (idx >= 0) newTasks[idx] = task;
    else newTasks.unshift(task);

    onSave({ ...data, tasks: newTasks });
    setIsModalOpen(false);
    showToast('Task Protocol Synchronized');
  };

  const exportCSV = () => {
    const headers = ['Content', 'Due Date', 'Priority', 'Status'];
    const rows = filteredTasks.map(t => [
      t.content.replace(/,/g, ''),
      t.dueDate,
      t.priority,
      t.completed ? 'Completed' : 'Pending'
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map(r => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `Tasks_Registry_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    showToast('Tasks CSV Generated');
  };

  return (
    <div className="space-y-8 animate-in pb-20">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight uppercase">Objective Matrix</h1>
          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1">Lifecycle Tracking</p>
        </div>
        <div className="flex gap-4">
          <button onClick={exportCSV} className="px-6 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black shadow-sm flex items-center gap-3 hover:bg-slate-50 transition-all uppercase tracking-widest text-[10px]">
            <i className="fas fa-file-csv"></i> Export Matrix
          </button>
          <button onClick={() => { setEditingTask({ content: '', dueDate: new Date().toISOString().split('T')[0], priority: 'medium' }); setIsModalOpen(true); }} className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-100 flex items-center gap-3">
            <i className="fas fa-plus"></i> New Objective
          </button>
        </div>
      </header>

      {/* Advanced Filter UI */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white p-4 rounded-[2rem] shadow-sm border border-slate-100">
        <div className="flex bg-slate-100 p-1 rounded-2xl">
          {['all', 'pending', 'completed'].map(f => (
            <button key={f} onClick={() => setStatusFilter(f as any)} className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${statusFilter === f ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}>
              {f}
            </button>
          ))}
        </div>
        <div className="flex bg-slate-100 p-1 rounded-2xl">
          {['all', 'low', 'medium', 'high'].map(f => (
            <button key={f} onClick={() => setPriorityFilter(f as any)} className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${priorityFilter === f ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}>
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filteredTasks.map(task => (
          <div key={task.id} className={`bg-white p-6 rounded-[2.5rem] border transition-all flex items-center justify-between group ${task.completed ? 'opacity-50 border-slate-50' : 'border-slate-100 hover:border-indigo-200 shadow-sm'}`}>
            <div className="flex items-center gap-6">
              <button 
                onClick={() => toggleTask(task.id)}
                className={`w-10 h-10 rounded-2xl border-2 flex items-center justify-center transition-all ${task.completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-100 hover:border-indigo-500'}`}
              >
                {task.completed && <i className="fas fa-check"></i>}
              </button>
              <div>
                <p className={`font-black text-slate-800 ${task.completed ? 'line-through' : ''}`}>{task.content}</p>
                <div className="flex gap-4 mt-1">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                    <i className="fas fa-calendar"></i> {task.dueDate}
                  </span>
                  <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${task.priority === 'high' ? 'bg-rose-50 text-rose-500' : task.priority === 'medium' ? 'bg-amber-50 text-amber-500' : 'bg-slate-100 text-slate-400'}`}>
                    {task.priority} Priority
                  </span>
                </div>
              </div>
            </div>
            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={() => { setEditingTask(task); setIsModalOpen(true); }} className="p-4 text-slate-200 hover:text-indigo-600 bg-slate-50 rounded-2xl"><i className="fas fa-pen"></i></button>
              <button onClick={() => deleteTask(task.id)} className="p-4 text-slate-200 hover:text-rose-500 bg-slate-50 rounded-2xl"><i className="fas fa-trash-alt"></i></button>
            </div>
          </div>
        ))}
        {filteredTasks.length === 0 && (
          <div className="py-32 text-center border-2 border-dashed border-slate-100 rounded-[3rem]">
            <i className="fas fa-clipboard-check text-4xl text-slate-100 mb-4"></i>
            <p className="text-slate-300 font-black uppercase tracking-widest text-[10px]">No matches discovered</p>
          </div>
        )}
      </div>

      <Modal title="Configure Objective" isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <div className="space-y-6">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Context</label>
            <textarea 
              value={editingTask?.content} 
              onChange={e => setEditingTask({...editingTask!, content: e.target.value})} 
              className="w-full px-6 py-5 bg-slate-50 rounded-[2rem] border-0 font-bold min-h-[140px]" 
              placeholder="Define objective..."
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Deadline</label>
              <input type="date" value={editingTask?.dueDate} onChange={e => setEditingTask({...editingTask!, dueDate: e.target.value})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Priority Node</label>
              <select value={editingTask?.priority} onChange={e => setEditingTask({...editingTask!, priority: e.target.value as any})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <button onClick={handleSave} className="w-full py-5 bg-indigo-600 text-white font-black rounded-[2rem] shadow-xl mt-4 uppercase tracking-widest text-[11px]">Authorize Execution</button>
        </div>
      </Modal>
    </div>
  );
};

export default TaskPage;

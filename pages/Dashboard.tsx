
import React, { useMemo } from 'react';
import { AppData } from '../types';

const Dashboard: React.FC<{ data: AppData; onNavigate: (p: string) => void }> = ({ data, onNavigate }) => {
  const stats = useMemo(() => {
    const pendingTasks = data.tasks.filter(t => !t.completed).length;
    const completedTasks = data.tasks.filter(t => t.completed).length;
    const journalCount = data.journal.length;
    const vaultNodes = data.credentials.length;
    
    return { pendingTasks, completedTasks, journalCount, vaultNodes };
  }, [data]);

  return (
    <div className="space-y-10 animate-in">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase">Activity Hub</h1>
          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1">Sovereign Lifecycle Node</p>
        </div>
        <button onClick={() => onNavigate('tasks')} className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-100 flex items-center gap-3 uppercase tracking-widest text-[10px]">
          <i className="fas fa-plus"></i> New Objective
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-100 hover:shadow-xl transition-all">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Pending</p>
          <p className="text-4xl font-black text-rose-500">{stats.pendingTasks}</p>
        </div>
        <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-100 hover:shadow-xl transition-all">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Completed</p>
          <p className="text-4xl font-black text-emerald-500">{stats.completedTasks}</p>
        </div>
        <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-100 hover:shadow-xl transition-all">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Journals</p>
          <p className="text-4xl font-black text-indigo-600">{stats.journalCount}</p>
        </div>
        <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-100 hover:shadow-xl transition-all">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Secrets</p>
          <p className="text-4xl font-black text-amber-500">{stats.vaultNodes}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
         <div className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-8 flex items-center gap-3">
               <i className="fas fa-check-double text-indigo-500"></i> Critical Objectives
            </h3>
            <div className="space-y-4">
               {data.tasks.filter(t => !t.completed && t.priority === 'high').slice(0, 5).map(task => (
                 <div key={task.id} className="flex justify-between items-center p-5 border border-rose-50 bg-rose-50/20 rounded-[2rem]">
                    <div>
                       <p className="font-black text-slate-800 text-sm uppercase">{task.content}</p>
                       <p className="text-[9px] font-black text-rose-400 uppercase mt-1">Immediate Execution Required</p>
                    </div>
                 </div>
               ))}
               {data.tasks.filter(t => !t.completed && t.priority === 'high').length === 0 && (
                 <div className="py-20 text-center text-slate-200 uppercase font-black tracking-widest text-[10px]">No high priority objectives</div>
               )}
            </div>
         </div>

         <div className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-8 flex items-center gap-3">
               <i className="fas fa-book text-indigo-500"></i> Recent Reflections
            </h3>
            <div className="space-y-4">
              {data.journal.slice(0, 5).map(entry => (
                <div key={entry.id} className="p-5 bg-slate-50 rounded-[2rem] border border-slate-100 hover:bg-white hover:shadow-md transition-all">
                  <p className="font-black text-slate-800 uppercase text-xs truncate">{entry.title}</p>
                  <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">Recorded: {entry.date}</p>
                </div>
              ))}
              {data.journal.length === 0 && (
                 <div className="py-20 text-center text-slate-200 uppercase font-black tracking-widest text-[10px]">No journal reflections found</div>
              )}
            </div>
         </div>
      </div>
    </div>
  );
};

export default Dashboard;

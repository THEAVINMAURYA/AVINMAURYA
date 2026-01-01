
import React, { useState, useMemo } from 'react';
import { AppData, JournalEntry } from '../types';
import Modal from '../components/Modal';

interface JournalPageProps {
  data: AppData;
  onSave: (newData: AppData) => void;
  showToast: (msg: string) => void;
}

const JournalPage: React.FC<JournalPageProps> = ({ data, onSave, showToast }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<Partial<JournalEntry> | null>(null);
  
  // New Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const filteredEntries = useMemo(() => {
    return (data.journal || [])
      .filter(e => 
        e.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
        e.content.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .sort((a, b) => {
        return sortOrder === 'newest' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
      });
  }, [data.journal, searchTerm, sortOrder]);

  const openAdd = () => {
    setEditingEntry({ id: Date.now().toString(), date: new Date().toISOString().split('T')[0], title: '', content: '', photos: [] });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!editingEntry?.title) return;
    const newList = [...data.journal];
    const index = newList.findIndex(e => e.id === editingEntry.id);
    if (index >= 0) newList[index] = editingEntry as JournalEntry;
    else newList.push(editingEntry as JournalEntry);
    onSave({ ...data, journal: newList });
    setIsModalOpen(false);
    showToast('Journal Secured');
  };

  const deleteEntry = (id: string) => {
    if (confirm('Permanently delete this entry?')) {
      onSave({ ...data, journal: data.journal.filter(e => e.id !== id) });
      showToast('Entry Removed');
    }
  };

  const exportCSV = () => {
    const headers = ['Date', 'Title', 'Content'];
    const rows = filteredEntries.map(e => [
      e.date,
      e.title.replace(/,/g, ''),
      e.content.replace(/,/g, '').replace(/\n/g, ' ')
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map(r => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `Journal_Reflections_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    showToast('Journal CSV Generated');
  };

  return (
    <div className="space-y-8 animate-in pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight uppercase">Daily Journal</h1>
          <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest mt-1">Reflections and Insights</p>
        </div>
        <div className="flex gap-4">
          <button onClick={exportCSV} className="px-6 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black shadow-sm flex items-center gap-3 hover:bg-slate-50 transition-all uppercase tracking-widest text-[10px]">
            <i className="fas fa-file-csv"></i> Export Reflections
          </button>
          <button onClick={openAdd} className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-100 flex items-center gap-3">
            <i className="fas fa-plus"></i> New Note
          </button>
        </div>
      </header>

      {/* Filter Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 relative">
          <i className="fas fa-search absolute left-6 top-1/2 -translate-y-1/2 text-slate-300"></i>
          <input 
            value={searchTerm} 
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search reflections..." 
            className="w-full pl-14 pr-6 py-4 bg-white border border-slate-100 rounded-2xl shadow-sm font-bold" 
          />
        </div>
        <div className="flex bg-white p-1 rounded-2xl border border-slate-100">
          <button onClick={() => setSortOrder('newest')} className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl ${sortOrder === 'newest' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400'}`}>Newest</button>
          <button onClick={() => setSortOrder('oldest')} className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl ${sortOrder === 'oldest' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400'}`}>Oldest</button>
        </div>
      </div>

      <div className="space-y-6">
        {filteredEntries.map((entry) => (
          <div key={entry.id} className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100 group hover:shadow-2xl transition-all relative overflow-hidden">
            <div className="flex justify-between items-center mb-6">
              <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em] bg-indigo-50 px-4 py-2 rounded-full">{entry.date}</span>
              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                 <button onClick={() => { setEditingEntry(entry); setIsModalOpen(true); }} className="p-3 text-slate-300 hover:text-indigo-600 bg-slate-50 rounded-xl"><i className="fas fa-edit"></i></button>
                 <button onClick={() => deleteEntry(entry.id)} className="p-3 text-slate-300 hover:text-rose-500 bg-slate-50 rounded-xl"><i className="fas fa-trash-alt"></i></button>
              </div>
            </div>
            <h3 className="text-2xl font-black text-slate-900 mb-4">{entry.title}</h3>
            <p className="text-slate-500 leading-relaxed font-medium whitespace-pre-wrap line-clamp-4">{entry.content}</p>
          </div>
        ))}
        {filteredEntries.length === 0 && (
          <div className="py-40 text-center border-2 border-dashed border-slate-100 rounded-[3rem]">
             <i className="fas fa-pen-nib text-4xl text-slate-100 mb-4"></i>
             <p className="text-slate-300 font-black uppercase tracking-widest text-[10px]">No matches discovered</p>
          </div>
        )}
      </div>

      <Modal title="Configure Journal Note" isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <div className="space-y-6">
           <input type="date" value={editingEntry?.date} onChange={e => setEditingEntry({...editingEntry!, date: e.target.value})} className="w-full p-4 bg-slate-50 rounded-2xl border-0 font-bold" />
           <input placeholder="Note Title..." value={editingEntry?.title} onChange={e => setEditingEntry({...editingEntry!, title: e.target.value})} className="w-full p-4 bg-slate-50 rounded-2xl border-0 font-bold" />
           <textarea rows={10} placeholder="Record your thoughts..." value={editingEntry?.content} onChange={e => setEditingEntry({...editingEntry!, content: e.target.value})} className="w-full p-6 bg-slate-50 rounded-[2rem] border-0 font-medium leading-relaxed outline-none" />
           <button onClick={handleSave} className="w-full py-5 bg-indigo-600 text-white font-black rounded-[2.5rem] shadow-xl mt-4 uppercase tracking-widest text-[11px]">Authorize Storage</button>
        </div>
      </Modal>
    </div>
  );
};

export default JournalPage;

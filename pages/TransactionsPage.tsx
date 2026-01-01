
import React, { useState, useMemo } from 'react';
import { AppData, Transaction, TransactionType } from '../types';
import Modal from '../components/Modal';

interface LedgerPageProps {
  data: AppData;
  onSave: (d: AppData) => void;
  showToast: (m: string) => void;
  search: string;
  setSearch: (val: string) => void;
  dateRange: { start: string, end: string };
  setDateRange: (range: { start: string, end: string }) => void;
}

const LedgerPage: React.FC<LedgerPageProps> = ({ data, onSave, showToast, search, setSearch, dateRange, setDateRange }) => {
  const [filter, setFilter] = useState<TransactionType | 'all'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Transaction> | null>(null);

  const filtered = useMemo(() => {
    return (data.transactions || [])
      .filter(t => (filter === 'all' || t.type === filter))
      .filter(t => {
        const term = search.toLowerCase();
        const account = data.accounts.find(a => a.id === t.account)?.name.toLowerCase() || '';
        const matchesSearch = t.description.toLowerCase().includes(term) || t.category.toLowerCase().includes(term) || (t.notes && t.notes.toLowerCase().includes(term)) || account.includes(term);
        const matchesStart = dateRange.start ? t.date >= dateRange.start : true;
        const matchesEnd = dateRange.end ? t.date <= dateRange.end : true;
        return matchesSearch && matchesStart && matchesEnd;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.transactions, filter, search, dateRange, data.accounts]);

  const summaryTotals = useMemo(() => {
    return filtered.reduce((acc, t) => {
      const isInflow = t.type === TransactionType.INCOME || t.type === TransactionType.SALE;
      if (isInflow) acc.inflow += t.amount;
      else acc.outflow += t.amount;
      return acc;
    }, { inflow: 0, outflow: 0 });
  }, [filtered]);

  const handleReset = () => {
    setSearch('');
    setDateRange({ start: '', end: '' });
    setFilter('all');
    showToast('Filters Reset');
  };

  const handleSave = () => {
    if (!editing?.description || !editing?.amount || !editing?.date) return;
    const trans: Transaction = {
      id: editing.id || Date.now().toString(),
      type: editing.type!,
      date: editing.date!,
      description: editing.description!,
      category: editing.category!,
      amount: editing.amount!,
      account: editing.account!,
      notes: editing.notes || ''
    };
    
    let tempTransactions = [...data.transactions];
    let accounts = [...data.accounts];

    const isInflow = (t: TransactionType) => t === TransactionType.INCOME || t === TransactionType.SALE;

    // Reverse Old Impact
    if (editing.id) {
       const old = tempTransactions.find(t => t.id === editing.id);
       if (old) {
          const oldAcc = accounts.find(a => a.id === old.account);
          if (oldAcc) {
            if (isInflow(old.type)) oldAcc.balance -= old.amount;
            else oldAcc.balance += old.amount;
          }
          tempTransactions = tempTransactions.filter(t => t.id !== editing.id);
       }
    }

    // Apply New Impact
    const newAcc = accounts.find(a => a.id === trans.account);
    if (newAcc) {
      if (isInflow(trans.type)) newAcc.balance += trans.amount;
      else newAcc.balance -= trans.amount;
    }

    tempTransactions.unshift(trans);
    onSave({ ...data, transactions: tempTransactions, accounts });
    setIsModalOpen(false);
    showToast('Financial Record Authorized');
  };

  const deleteTransaction = (id: string) => {
    if (!confirm('Purge this record from system?')) return;
    const trans = data.transactions.find(t => t.id === id);
    if (!trans) return;
    const isInflow = (type: TransactionType) => type === TransactionType.INCOME || type === TransactionType.SALE;
    
    const accounts = data.accounts.map(a => {
      if (a.id === trans.account) {
        const delta = isInflow(trans.type) ? -trans.amount : trans.amount;
        return { ...a, balance: a.balance + delta };
      }
      return a;
    });

    onSave({ ...data, transactions: data.transactions.filter(t => t.id !== id), accounts });
    showToast('Record Purged');
  };

  const exportCSV = () => {
    const headers = ['Date', 'Description', 'Category', 'Type', 'Amount', 'Account', 'Notes'];
    const rows = filtered.map(t => [
      t.date,
      t.description.replace(/,/g, ''),
      t.category,
      t.type,
      t.amount.toString(),
      data.accounts.find(a => a.id === t.account)?.name || 'N/A',
      (t.notes || '').replace(/,/g, '')
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map(r => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `Transactions_Export_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    showToast('Ledger CSV Generated');
  };

  return (
    <div className="space-y-8 animate-in pb-20">
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase">Authority Ledger</h1>
          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1">Sovereign Financial Record</p>
        </div>
        <div className="flex gap-4">
          <button onClick={exportCSV} className="px-6 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black shadow-sm flex items-center gap-3 hover:bg-slate-50 transition-all uppercase tracking-widest text-[10px]">
            <i className="fas fa-file-csv"></i> Export Ledger
          </button>
          <button onClick={() => { setEditing({ id: '', type: TransactionType.EXPENSE, date: new Date().toISOString().split('T')[0], amount: 0, description: '', category: data.categories.expense[0], account: data.accounts[0]?.id }); setIsModalOpen(true); }} className="px-8 py-4 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-100 flex items-center gap-2 hover:scale-105 transition-all">
            <i className="fas fa-plus"></i> Manual Authority Entry
          </button>
        </div>
      </header>

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm border-l-4 border-l-emerald-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Filtered Inflow</p>
          <p className="text-3xl font-black text-emerald-500">₹{summaryTotals.inflow.toLocaleString()}</p>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm border-l-4 border-l-rose-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Filtered Outflow</p>
          <p className="text-3xl font-black text-rose-500">₹{summaryTotals.outflow.toLocaleString()}</p>
        </div>
        <div className="bg-slate-900 p-8 rounded-[2.5rem] shadow-xl border-l-4 border-l-indigo-500 text-white">
          <p className="text-[10px] font-black opacity-40 uppercase tracking-widest mb-2">Net Period Balance</p>
          <p className={`text-3xl font-black ${summaryTotals.inflow >= summaryTotals.outflow ? 'text-white' : 'text-rose-400'}`}>
            ₹{(summaryTotals.inflow - summaryTotals.outflow).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-4 items-end">
          <div className="relative lg:col-span-2">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Search Context</p>
            <i className="fas fa-search absolute left-5 top-[46px] -translate-y-1/2 text-slate-300"></i>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter records..." className="w-full pl-12 pr-6 py-4 bg-slate-50 border-0 rounded-2xl font-bold text-sm" />
          </div>
          
          <div className="lg:col-span-2">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Date Range</p>
            <div className="flex gap-2 items-center bg-slate-50 p-2 rounded-2xl border border-slate-100">
              <input 
                type="date" 
                value={dateRange.start} 
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className="bg-transparent px-2 py-2 text-[10px] font-black uppercase border-0 outline-none w-full"
              />
              <span className="text-slate-300 font-black text-[10px]">TO</span>
              <input 
                type="date" 
                value={dateRange.end} 
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className="bg-transparent px-2 py-2 text-[10px] font-black uppercase border-0 outline-none w-full"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Modal Filter</p>
            <div className="flex bg-slate-100 p-1 rounded-2xl">
               {['all', TransactionType.INCOME, TransactionType.EXPENSE].map(t => (
                  <button key={t} onClick={() => setFilter(t as any)} className={`flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${filter === t ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}>{t}</button>
               ))}
            </div>
          </div>

          <div className="lg:col-span-1">
             <button onClick={handleReset} className="w-full py-4 bg-slate-50 border border-slate-100 rounded-2xl text-slate-400 hover:text-indigo-600 hover:bg-white transition-all flex items-center justify-center gap-2 group shadow-sm">
                <i className="fas fa-rotate-left text-xs group-hover:rotate-[-45deg] transition-transform"></i>
                <span className="text-[10px] font-black uppercase tracking-widest">Clear</span>
             </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50/50">
            <tr>
              <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Execution</th>
              <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Context</th>
              <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Impact</th>
              <th className="px-8 py-6"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.map(t => {
              const isInflow = t.type === TransactionType.INCOME || t.type === TransactionType.SALE;
              return (
                <tr key={t.id} className="group hover:bg-slate-50/50 transition-all">
                  <td className="px-8 py-6 text-xs font-bold text-slate-400">{t.date}</td>
                  <td className="px-8 py-6">
                    <p className="text-sm font-black text-slate-800 uppercase tracking-tight">{t.description}</p>
                    <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">{t.category}</span>
                  </td>
                  <td className={`px-8 py-6 text-right font-black ${isInflow ? 'text-emerald-500' : 'text-rose-500'}`}>
                    {isInflow ? '+' : '-'} ₹{t.amount.toLocaleString()}
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex gap-3 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setEditing(t); setIsModalOpen(true); }} className="text-slate-300 hover:text-indigo-600"><i className="fas fa-edit"></i></button>
                      <button onClick={() => deleteTransaction(t.id)} className="text-slate-300 hover:text-rose-500"><i className="fas fa-trash-alt"></i></button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="py-20 text-center text-slate-200 uppercase font-black tracking-widest text-[10px]">
                  No financial nodes discovered in current scope
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal title="Configure Authority Record" isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <div className="space-y-6">
           <div className="flex bg-slate-100 p-1.5 rounded-2xl">
              {[TransactionType.INCOME, TransactionType.EXPENSE].map(t => (
                <button key={t} onClick={() => setEditing({...editing!, type: t})} className={`flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${editing?.type === t ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}>{t}</button>
              ))}
           </div>
           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Entry Date</label>
                <input type="date" value={editing?.date} onChange={e => setEditing({...editing!, date: e.target.value})} className="w-full bg-slate-50 p-4 rounded-2xl font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Valuation (₹)</label>
                <input type="number" placeholder="0.00" value={editing?.amount || ''} onChange={e => setEditing({...editing!, amount: parseFloat(e.target.value) || 0})} className="w-full bg-slate-50 p-4 rounded-2xl font-bold" />
              </div>
           </div>
           <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Description</label>
              <input placeholder="Transaction Context..." value={editing?.description} onChange={e => setEditing({...editing!, description: e.target.value})} className="w-full bg-slate-50 p-4 rounded-2xl font-bold" />
           </div>
           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Category</label>
                <select value={editing?.category} onChange={e => setEditing({...editing!, category: e.target.value})} className="w-full bg-slate-50 p-4 rounded-2xl font-bold">
                  {(editing?.type === TransactionType.INCOME) ? data.categories.income.map(c => <option key={c}>{c}</option>) : data.categories.expense.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Settlement Account</label>
                <select value={editing?.account} onChange={e => setEditing({...editing!, account: e.target.value})} className="w-full bg-slate-50 p-4 rounded-2xl font-bold">
                  {data.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
           </div>
           <button onClick={handleSave} className="w-full py-5 bg-indigo-600 text-white font-black rounded-3xl uppercase tracking-widest text-[11px] mt-4">Synchronize Authority Entry</button>
        </div>
      </Modal>
    </div>
  );
};

export default LedgerPage;


import React, { useState, useMemo } from 'react';
import { AppData, Account, AccountType, TransactionType, Transaction } from '../types';
import Modal from '../components/Modal';

interface AccountsPageProps {
  data: AppData;
  onSave: (newData: AppData) => void;
  showToast: (msg: string) => void;
}

const AccountsPage: React.FC<AccountsPageProps> = ({ data, onSave, showToast }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Partial<Account> | null>(null);
  const [viewingLedgerAcc, setViewingLedgerAcc] = useState<Account | null>(null);

  const [ledgerStart, setLedgerStart] = useState('');
  const [ledgerEnd, setLedgerEnd] = useState('');

  const [transferData, setTransferData] = useState({
    fromId: data.accounts[0]?.id || '',
    toId: data.accounts[1]?.id || '',
    amount: 0,
    date: new Date().toISOString().split('T')[0],
    notes: ''
  });

  const openAdd = () => {
    setEditingAccount({
      id: Date.now().toString(),
      name: '',
      bankName: '',
      accountNumber: '',
      ifsc: '',
      branch: '',
      holderName: '',
      balance: 0,
      openingBalance: 0,
      type: AccountType.BANK
    });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!editingAccount?.name) return;
    const newList = [...data.accounts];
    const index = newList.findIndex(a => a.id === editingAccount.id);
    
    // Recalculate balance based on opening + transactions
    const accTransactions = data.transactions.filter(t => t.account === editingAccount.id);
    const calculatedBalance = (editingAccount.openingBalance || 0) + accTransactions.reduce((sum, t) => {
      const isInc = t.type === TransactionType.INCOME || t.type === TransactionType.SALE;
      return isInc ? sum + t.amount : sum - t.amount;
    }, 0);

    const finalAccount = { ...editingAccount as Account, balance: calculatedBalance };

    if (index >= 0) newList[index] = finalAccount;
    else newList.push(finalAccount);

    onSave({ ...data, accounts: newList });
    setIsModalOpen(false);
    showToast('Account Node Updated');
  };

  const handleTransfer = () => {
    if (transferData.fromId === transferData.toId) return showToast('Select different accounts');
    if (transferData.amount <= 0) return showToast('Invalid amount');

    const fromAcc = data.accounts.find(a => a.id === transferData.fromId);
    const toAcc = data.accounts.find(a => a.id === transferData.toId);
    if (!fromAcc || !toAcc) return;

    const timestamp = Date.now();
    
    const outTrans: Transaction = {
      id: `tf-out-${timestamp}`,
      type: TransactionType.EXPENSE,
      date: transferData.date,
      description: `Transfer to ${toAcc.name}`,
      category: 'Transfer',
      account: transferData.fromId,
      amount: transferData.amount
    };

    const inTrans: Transaction = {
      id: `tf-in-${timestamp}`,
      type: TransactionType.INCOME,
      date: transferData.date,
      description: `Transfer from ${fromAcc.name}`,
      category: 'Transfer',
      account: transferData.toId,
      amount: transferData.amount
    };

    const newAccounts = data.accounts.map(a => {
      if (a.id === transferData.fromId) return { ...a, balance: a.balance - transferData.amount };
      if (a.id === transferData.toId) return { ...a, balance: a.balance + transferData.amount };
      return a;
    });

    onSave({
      ...data,
      accounts: newAccounts,
      transactions: [outTrans, inTrans, ...data.transactions]
    });

    setIsTransferModalOpen(false);
    showToast('Funds Migrated');
  };

  const accountLedgerData = useMemo(() => {
    if (!viewingLedgerAcc) return [];
    let running = viewingLedgerAcc.openingBalance || 0;
    return data.transactions
      .filter(t => t.account === viewingLedgerAcc.id)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(t => {
        const isInc = t.type === TransactionType.INCOME || t.type === TransactionType.SALE;
        running += isInc ? t.amount : -t.amount;
        return { ...t, runningBalance: running };
      })
      .filter(t => (ledgerStart ? t.date >= ledgerStart : true) && (ledgerEnd ? t.date <= ledgerEnd : true))
      .reverse();
  }, [viewingLedgerAcc, data.transactions, ledgerStart, ledgerEnd]);

  const exportAccountLedgerCSV = () => {
    if (!viewingLedgerAcc) return;
    const headers = ['Date', 'Description', 'Category', 'Debit (-)', 'Credit (+)', 'Running Balance'];
    const rows = accountLedgerData.map(l => {
      const isOut = l.type === TransactionType.EXPENSE || l.type === TransactionType.PURCHASE;
      return [
        l.date,
        l.description.replace(/,/g, ''),
        l.category,
        isOut ? l.amount.toString() : '0',
        !isOut ? l.amount.toString() : '0',
        l.runningBalance.toString()
      ];
    });
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map(r => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `${viewingLedgerAcc.name}_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    showToast('Account Ledger Exported');
  };

  const stats = useMemo(() => {
    const assets = data.accounts.filter(a => a.type !== AccountType.LOAN).reduce((s, a) => s + a.balance, 0);
    const liabilities = data.accounts.filter(a => a.type === AccountType.LOAN).reduce((s, a) => s + Math.abs(a.balance), 0);
    const cash = data.accounts.filter(a => a.type === AccountType.CASH).reduce((s, a) => s + a.balance, 0);
    const bank = data.accounts.filter(a => a.type === AccountType.BANK).reduce((s, a) => s + a.balance, 0);
    return { assets, liabilities, net: assets - liabilities, cash, bank };
  }, [data.accounts]);

  const copyToClipboard = (text: string | undefined, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    showToast(`${label} copied!`);
  };

  const exportCSV = () => {
    const headers = ['Name', 'Institution', 'Type', 'Account Number', 'IFSC', 'Branch', 'Holder', 'Balance'];
    const rows = data.accounts.map(acc => [
      acc.name.replace(/,/g, ''),
      (acc.bankName || 'N/A').replace(/,/g, ''),
      acc.type,
      acc.accountNumber || 'N/A',
      acc.ifsc || 'N/A',
      (acc.branch || 'N/A').replace(/,/g, ''),
      (acc.holderName || 'N/A').replace(/,/g, ''),
      acc.balance.toString()
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map(r => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `Capital_Accounts_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    showToast('Accounts CSV Generated');
  };

  return (
    <div className="space-y-10 animate-in pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight uppercase">Capital Management</h1>
          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1">Multi-Channel Fund Reconciliation</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <button onClick={exportCSV} className="px-6 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black shadow-sm flex items-center gap-3 hover:bg-slate-50 transition-all uppercase tracking-widest text-[10px]">
            <i className="fas fa-file-csv"></i> Export Node
          </button>
          <button onClick={() => setIsTransferModalOpen(true)} className="px-6 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black shadow-sm flex items-center gap-3 hover:bg-slate-50 transition-all uppercase tracking-widest text-[10px]">
            <i className="fas fa-shuffle"></i> Fund Transfer
          </button>
          <button onClick={openAdd} className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-100 flex items-center gap-3 hover:scale-105 transition-all uppercase tracking-widest text-[10px]">
            <i className="fas fa-plus"></i> Add Account
          </button>
        </div>
      </header>

      {/* Financial Metrics Hub */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {[
          { label: 'Cash Balance', val: stats.cash, color: 'emerald' },
          { label: 'Bank Balance', val: stats.bank, color: 'blue' },
          { label: 'Total Assets', val: stats.assets, color: 'slate' },
          { label: 'Liabilities', val: stats.liabilities, color: 'rose' },
          { label: 'Net Worth', val: stats.net, color: 'indigo' }
        ].map(s => (
          <div key={s.label} className={`bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm border-l-4 border-l-${s.color}-500 transition-all hover:scale-105`}>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</p>
            <p className={`text-2xl font-black text-${s.color}-600`}>₹{s.val.toLocaleString()}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {data.accounts.map((acc) => (
          <div key={acc.id} className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-100 hover:shadow-2xl transition-all group relative overflow-hidden flex flex-col justify-between min-h-[400px]">
            <div>
              <div className="flex justify-between items-start mb-6">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl ${acc.type === AccountType.BANK ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'}`}>
                  <i className={`fas ${acc.type === AccountType.BANK ? 'fa-building-columns' : 'fa-wallet'}`}></i>
                </div>
                <div className="flex gap-2">
                   <button onClick={() => setViewingLedgerAcc(acc)} className="p-3 bg-slate-50 text-slate-400 hover:text-indigo-600 rounded-xl transition-all hover:scale-110" title="View Ledger">
                     <i className="fas fa-list-ul"></i>
                   </button>
                   <button onClick={() => { setEditingAccount(acc); setIsModalOpen(true); }} className="p-3 bg-slate-50 text-slate-400 hover:text-indigo-600 rounded-xl transition-all hover:scale-110" title="Edit Settings">
                     <i className="fas fa-pen-to-square"></i>
                   </button>
                </div>
              </div>

              <h3 className="text-xl font-black text-slate-900 mb-2">{acc.name}</h3>
              <div className="space-y-3 mb-6 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Institution</span>
                  <p className="text-[11px] font-black text-slate-600 uppercase tracking-tight">{acc.bankName || 'Personal Vault'}</p>
                </div>
                
                {acc.accountNumber && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">ACC NO:</span>
                    <p className="text-[12px] font-black text-slate-800 font-mono flex items-center justify-between group/copy" onClick={() => copyToClipboard(acc.accountNumber, 'Account Number')}>
                      {acc.accountNumber} <i className="fas fa-copy text-[10px] text-slate-300 group-hover/copy:text-indigo-500 cursor-pointer"></i>
                    </p>
                  </div>
                )}

                {acc.ifsc && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">IFSC:</span>
                    <p className="text-[12px] font-black text-slate-800 font-mono">{acc.ifsc} <span className="text-slate-300 ml-1">|</span> <span className="text-[10px] text-slate-400">{acc.branch || 'MAIN'}</span></p>
                  </div>
                )}

                {acc.holderName && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Holder</span>
                    <p className="text-[11px] font-black text-slate-600 uppercase">{acc.holderName}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-6 border-t border-slate-50 flex justify-between items-end">
               <div>
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Book Balance</p>
                 <p className="text-3xl font-black text-slate-900 tracking-tighter">₹{acc.balance.toLocaleString()}</p>
               </div>
               <div className="flex flex-col items-end gap-2">
                 <button onClick={() => setViewingLedgerAcc(acc)} className="text-[9px] font-black text-indigo-500 uppercase tracking-widest bg-indigo-50 px-3 py-1.5 rounded-full hover:bg-indigo-600 hover:text-white transition-all">
                   Ledger View <i className="fas fa-arrow-right ml-1"></i>
                 </button>
                 <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 px-3 py-1 rounded-full border border-slate-100">{acc.type}</span>
               </div>
            </div>
          </div>
        ))}
        {data.accounts.length === 0 && (
          <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-100 rounded-[3rem]">
            <p className="text-slate-300 font-black uppercase tracking-widest text-xs">No account nodes defined</p>
          </div>
        )}
      </div>

      <Modal title="Configure Account Profile" isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <div className="space-y-6">
           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Account Display Name</label>
                <input value={editingAccount?.name} onChange={e => setEditingAccount({...editingAccount!, name: e.target.value})} className="w-full px-5 py-4 bg-slate-50 rounded-2xl border-0 font-bold" placeholder="e.g. Primary Savings" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Type</label>
                <select value={editingAccount?.type} onChange={e => setEditingAccount({...editingAccount!, type: e.target.value as any})} className="w-full px-5 py-4 bg-slate-50 rounded-2xl border-0 font-bold">
                   <option value={AccountType.BANK}>Bank Account</option>
                   <option value={AccountType.CASH}>Cash / Wallet</option>
                   <option value={AccountType.LOAN}>Liability / Loan</option>
                </select>
              </div>
           </div>

           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Institution / Bank Name</label>
                <input value={editingAccount?.bankName} onChange={e => setEditingAccount({...editingAccount!, bankName: e.target.value})} className="w-full px-5 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Account Number</label>
                <input value={editingAccount?.accountNumber} onChange={e => setEditingAccount({...editingAccount!, accountNumber: e.target.value})} className="w-full px-5 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
           </div>

           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">IFSC Code</label>
                <input value={editingAccount?.ifsc} onChange={e => setEditingAccount({...editingAccount!, ifsc: e.target.value})} className="w-full px-5 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Branch</label>
                <input value={editingAccount?.branch} onChange={e => setEditingAccount({...editingAccount!, branch: e.target.value})} className="w-full px-5 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
           </div>

           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Opening Balance (₹)</label>
                <input type="number" value={editingAccount?.openingBalance || ''} onChange={e => setEditingAccount({...editingAccount!, openingBalance: parseFloat(e.target.value) || 0})} className="w-full px-5 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Holder Name</label>
                <input value={editingAccount?.holderName} onChange={e => setEditingAccount({...editingAccount!, holderName: e.target.value})} className="w-full px-5 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
           </div>
           <button onClick={handleSave} className="w-full py-5 bg-indigo-600 text-white font-black rounded-3xl shadow-xl mt-4 uppercase tracking-widest text-[11px] transition-all hover:bg-indigo-700">Authorize Profile Update</button>
        </div>
      </Modal>

      <Modal title={`Interactive Ledger: ${viewingLedgerAcc?.name}`} isOpen={!!viewingLedgerAcc} onClose={() => setViewingLedgerAcc(null)} maxWidth="max-w-4xl">
         <div className="space-y-6">
            <div className="flex flex-col md:flex-row items-end gap-4 bg-slate-50 p-6 rounded-3xl border border-slate-100">
               <div className="flex-1 space-y-1">
                 <label className="text-[9px] font-black text-slate-400 uppercase ml-1">From</label>
                 <input type="date" value={ledgerStart} onChange={e => setLedgerStart(e.target.value)} className="w-full bg-white p-3 rounded-xl font-bold text-xs border-0 shadow-sm" />
               </div>
               <div className="flex-1 space-y-1">
                 <label className="text-[9px] font-black text-slate-400 uppercase ml-1">To</label>
                 <input type="date" value={ledgerEnd} onChange={e => setLedgerEnd(e.target.value)} className="w-full bg-white p-3 rounded-xl font-bold text-xs border-0 shadow-sm" />
               </div>
               <button onClick={exportAccountLedgerCSV} className="px-6 py-3.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-black shadow-sm flex items-center gap-2 hover:bg-slate-50 transition-all uppercase tracking-widest text-[9px]">
                 <i className="fas fa-file-csv"></i> Export Ledger
               </button>
            </div>
            <div className="overflow-x-auto rounded-3xl border border-slate-100">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                     <tr>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Context</th>
                        <th className="px-6 py-4 text-right">Debit (-)</th>
                        <th className="px-6 py-4 text-right">Credit (+)</th>
                        <th className="px-6 py-4 text-right">Balance</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                     {accountLedgerData.map(l => {
                        const isOut = l.type === TransactionType.EXPENSE || l.type === TransactionType.PURCHASE;
                        return (
                          <tr key={l.id} className="text-xs hover:bg-slate-50 transition-colors">
                             <td className="px-6 py-4 font-bold text-slate-400">{l.date}</td>
                             <td className="px-6 py-4 font-black text-slate-800 uppercase tracking-tight">{l.description}</td>
                             <td className="px-6 py-4 text-right font-black text-rose-500">{isOut ? `₹${l.amount.toLocaleString()}` : '-'}</td>
                             <td className="px-6 py-4 text-right font-black text-emerald-500">{!isOut ? `₹${l.amount.toLocaleString()}` : '-'}</td>
                             <td className="px-6 py-4 text-right font-black text-slate-900">₹{l.runningBalance.toLocaleString()}</td>
                          </tr>
                        );
                     })}
                     {accountLedgerData.length === 0 && (
                       <tr>
                         <td colSpan={5} className="py-20 text-center text-[10px] font-black text-slate-300 uppercase tracking-widest">No transactions discovered in this window</td>
                       </tr>
                     )}
                  </tbody>
               </table>
            </div>
         </div>
      </Modal>
    </div>
  );
};

export default AccountsPage;

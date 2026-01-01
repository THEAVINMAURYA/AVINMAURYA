
import React, { useState, useMemo } from 'react';
import { AppData, Credential, CredentialItem } from '../types';
import Modal from '../components/Modal';

interface VaultPageProps {
  data: AppData;
  onSave: (newData: AppData) => void;
  showToast: (msg: string) => void;
}

const VaultPage: React.FC<VaultPageProps> = ({ data, onSave, showToast }) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | 'social' | 'bank' | 'work' | 'other'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRevealModalOpen, setIsRevealModalOpen] = useState(false);
  const [editingVault, setEditingVault] = useState<Partial<Credential> | null>(null);
  
  const [revealTarget, setRevealTarget] = useState<{ vaultId: string, itemIdx: number, field: 'pass' | 'subPass' } | null>(null);
  const [revealPassword, setRevealPassword] = useState('');
  const [revealedValue, setRevealedValue] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return data.credentials.filter(c => {
      const matchesSearch = c.clientName.toLowerCase().includes(search.toLowerCase()) || 
                           c.email.toLowerCase().includes(search.toLowerCase()) ||
                           (c.pan && c.pan.toLowerCase().includes(search.toLowerCase())) ||
                           (c.tan && c.tan.toLowerCase().includes(search.toLowerCase()));
      const matchesCat = catFilter === 'all' || c.category === catFilter;
      return matchesSearch && matchesCat;
    });
  }, [data.credentials, search, catFilter]);

  const openAdd = () => {
    setEditingVault({
      id: Date.now().toString(),
      clientName: '',
      email: '',
      phone: '',
      address: '',
      pan: '',
      tan: '',
      category: 'other',
      items: [{ label: 'Primary Access', user: '', pass: '', subPass: '', link: '' }]
    });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!editingVault?.clientName) return;
    const newList = [...data.credentials];
    const index = newList.findIndex(v => v.id === editingVault.id);
    if (index >= 0) newList[index] = editingVault as Credential;
    else newList.push(editingVault as Credential);

    onSave({ ...data, credentials: newList });
    setIsModalOpen(false);
    showToast('Identity Node Synchronized');
  };

  const handleRevealAttempt = (e: React.FormEvent) => {
    e.preventDefault();
    if (revealPassword === data.auth.password) {
      const vault = data.credentials.find(v => v.id === revealTarget?.vaultId);
      const item = vault?.items[revealTarget!.itemIdx];
      const val = revealTarget?.field === 'subPass' ? item?.subPass : item?.pass;
      setRevealedValue(val || 'N/A');
    } else {
      showToast('Authority Denied: Invalid Key');
    }
    setRevealPassword('');
  };

  const closeReveal = () => {
    setIsRevealModalOpen(false);
    setRevealTarget(null);
    setRevealedValue(null);
    setRevealPassword('');
  };

  const copyToClipboard = (val: string | undefined, label: string) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    showToast(`${label} Copied to Buffer`);
  };

  const addItemSet = () => {
    if (!editingVault) return;
    const items = [...(editingVault.items || []), { label: `Node ${ (editingVault.items?.length || 0) + 1}`, user: '', pass: '', subPass: '', link: '' }];
    setEditingVault({ ...editingVault, items });
  };

  const exportCSV = () => {
    const headers = ['Client', 'Category', 'Email', 'Phone', 'PAN', 'TAN', 'Nodes_Count'];
    const rows = filtered.map(c => [
      c.clientName.replace(/,/g, ''),
      c.category,
      c.email,
      c.phone || 'N/A',
      c.pan || 'N/A',
      c.tan || 'N/A',
      (c.items?.length || 0).toString()
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map(r => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `Vault_Registry_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    showToast('Vault CSV Generated');
  };

  return (
    <div className="space-y-10 animate-in pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight uppercase">Secure Vault</h1>
          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1">Sovereign Identity Protocol</p>
        </div>
        <div className="flex gap-4">
          <button onClick={exportCSV} className="px-6 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black shadow-sm flex items-center gap-3 hover:bg-slate-50 transition-all uppercase tracking-widest text-[10px]">
            <i className="fas fa-file-csv"></i> Export Vault
          </button>
          <button onClick={openAdd} className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-100 flex items-center gap-3">
            <i className="fas fa-user-plus"></i> Initialize Client Profile
          </button>
        </div>
      </header>

      <div className="flex flex-col gap-4">
        <div className="relative">
          <i className="fas fa-search absolute left-6 top-1/2 -translate-y-1/2 text-slate-300"></i>
          <input type="text" placeholder="Search by Client Name, PAN, TAN or Email..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-14 pr-6 py-5 bg-white border border-slate-100 rounded-[2.5rem] shadow-sm font-bold" />
        </div>
        <div className="flex bg-white p-1 rounded-[2.5rem] border border-slate-100 overflow-x-auto no-scrollbar">
          {['all', 'social', 'bank', 'work', 'other'].map(cat => (
            <button key={cat} onClick={() => setCatFilter(cat as any)} className={`flex-1 px-8 py-3 text-[10px] font-black uppercase tracking-widest rounded-3xl transition-all whitespace-nowrap ${catFilter === cat ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400'}`}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filtered.map(item => (
          <div key={item.id} className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-100 hover:shadow-2xl transition-all relative group flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center text-xl">
                <i className="fas fa-user-shield"></i>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setEditingVault(item); setIsModalOpen(true); }} className="p-3 bg-slate-50 text-slate-300 hover:text-indigo-600 rounded-xl transition-colors"><i className="fas fa-pen-to-square"></i></button>
                <button onClick={() => { if(confirm('Purge Identity Node?')) onSave({...data, credentials: data.credentials.filter(c => c.id !== item.id)}); showToast('Node Removed'); }} className="p-3 bg-slate-50 text-slate-300 hover:text-rose-500 rounded-xl transition-colors"><i className="fas fa-trash"></i></button>
              </div>
            </div>
            
            <h3 className="text-xl font-black text-slate-900 tracking-tight mb-1">{item.clientName}</h3>
            <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-6">{item.category} | {item.email || 'NO_EMAIL'}</p>
            
            {/* Client Metadata - Copyable Fields */}
            <div className="grid grid-cols-2 gap-3 mb-6">
               {[
                 { label: 'PAN', val: item.pan },
                 { label: 'TAN', val: item.tan },
                 { label: 'PHONE', val: item.phone }
               ].filter(f => f.val).map(f => (
                 <div key={f.label} onClick={() => copyToClipboard(f.val, f.label)} className="bg-slate-50 p-3 rounded-2xl border border-slate-100 cursor-pointer hover:bg-white transition-all group/item relative">
                    <p className="text-[7px] font-black text-slate-300 uppercase tracking-widest mb-1">{f.label}</p>
                    <p className="text-[10px] font-black text-slate-600 truncate">{f.val}</p>
                    <i className="fas fa-copy absolute top-3 right-3 text-[8px] text-slate-200 group-hover/item:text-indigo-400"></i>
                 </div>
               ))}
               {item.address && (
                 <div onClick={() => copyToClipboard(item.address, 'ADDRESS')} className="bg-slate-50 p-3 rounded-2xl border border-slate-100 cursor-pointer hover:bg-white transition-all col-span-2 group/item relative">
                    <p className="text-[7px] font-black text-slate-300 uppercase tracking-widest mb-1">ADDRESS</p>
                    <p className="text-[9px] font-bold text-slate-600 line-clamp-2">{item.address}</p>
                    <i className="fas fa-copy absolute top-3 right-3 text-[8px] text-slate-200 group-hover/item:text-indigo-400"></i>
                 </div>
               )}
            </div>

            {/* Login Credential Items */}
            <div className="space-y-4 flex-1">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 pb-2">Access Nodes</p>
              {item.items.map((field, i) => (
                <div key={i} className="p-5 bg-slate-50/50 rounded-[2.5rem] border border-slate-100 space-y-4">
                   <p className="text-[8px] font-black text-indigo-500 uppercase tracking-widest text-center mb-1">{field.label || `NODE ${i+1}`}</p>
                   
                   <div className="flex items-center justify-between gap-4 p-3 bg-white rounded-2xl border border-slate-100">
                      <div className="flex flex-col flex-1 overflow-hidden">
                        <span className="text-[7px] font-black text-slate-300 uppercase">USER ID</span>
                        <p className="text-[10px] font-bold text-slate-700 truncate">{field.user || 'UNSET'}</p>
                      </div>
                      <button onClick={() => copyToClipboard(field.user, 'USER ID')} className="p-2 text-slate-200 hover:text-indigo-600"><i className="fas fa-copy"></i></button>
                   </div>

                   <div className="flex items-center justify-between gap-4 p-3 bg-white rounded-2xl border border-slate-100">
                      <div className="flex flex-col flex-1">
                        <span className="text-[7px] font-black text-slate-300 uppercase">PASSWORD</span>
                        <p className="text-[10px] font-black text-slate-300 tracking-widest">••••••••</p>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => { setRevealTarget({ vaultId: item.id, itemIdx: i, field: 'pass' }); setIsRevealModalOpen(true); }} className="p-2 text-indigo-300 hover:text-indigo-600"><i className="fas fa-eye"></i></button>
                        <button onClick={() => copyToClipboard(field.pass, 'PASSWORD')} className="p-2 text-slate-200 hover:text-indigo-600"><i className="fas fa-copy"></i></button>
                      </div>
                   </div>

                   {field.subPass && (
                     <div className="flex items-center justify-between gap-4 p-3 bg-white rounded-2xl border border-slate-100">
                        <div className="flex flex-col flex-1">
                          <span className="text-[7px] font-black text-slate-300 uppercase">SUB-PASSWORD</span>
                          <p className="text-[10px] font-black text-slate-300 tracking-widest">••••••••</p>
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => { setRevealTarget({ vaultId: item.id, itemIdx: i, field: 'subPass' }); setIsRevealModalOpen(true); }} className="p-2 text-indigo-300 hover:text-indigo-600"><i className="fas fa-eye"></i></button>
                          <button onClick={() => copyToClipboard(field.subPass, 'SUB-PASSWORD')} className="p-2 text-slate-200 hover:text-indigo-600"><i className="fas fa-copy"></i></button>
                        </div>
                     </div>
                   )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Modal title="Identity Configuration" isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <div className="space-y-6">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Client Full Name</label>
                <input value={editingVault?.clientName} onChange={e => setEditingVault({...editingVault!, clientName: e.target.value})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Client Email</label>
                <input value={editingVault?.email} onChange={e => setEditingVault({...editingVault!, email: e.target.value})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
           </div>

           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Phone Number</label>
                <input value={editingVault?.phone} onChange={e => setEditingVault({...editingVault!, phone: e.target.value})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Category</label>
                <select value={editingVault?.category} onChange={e => setEditingVault({...editingVault!, category: e.target.value as any})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold">
                   <option value="social">Social Media</option>
                   <option value="bank">Financial / Bank</option>
                   <option value="work">Operational / Work</option>
                   <option value="other">General / Others</option>
                </select>
              </div>
           </div>

           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">PAN Number</label>
                <input value={editingVault?.pan} onChange={e => setEditingVault({...editingVault!, pan: e.target.value})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">TAN Number</label>
                <input value={editingVault?.tan} onChange={e => setEditingVault({...editingVault!, tan: e.target.value})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold" />
              </div>
           </div>

           <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Mailing Address</label>
              <textarea value={editingVault?.address} onChange={e => setEditingVault({...editingVault!, address: e.target.value})} className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-0 font-bold min-h-[100px]" />
           </div>

           <div className="space-y-6">
              <div className="flex justify-between items-center border-b border-slate-50 pb-2">
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Login Portals</p>
                 <button onClick={addItemSet} className="text-[10px] font-black text-indigo-500 uppercase tracking-widest hover:underline">+ Add Login Node</button>
              </div>
              <div className="space-y-4 max-h-[300px] overflow-y-auto no-scrollbar">
                {editingVault?.items?.map((item, i) => (
                  <div key={i} className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 space-y-4 relative">
                    <button onClick={() => { if(editingVault.items!.length > 1) { const items = [...editingVault.items!]; items.splice(i, 1); setEditingVault({...editingVault, items}); } }} className="absolute top-4 right-4 text-slate-300 hover:text-rose-500"><i className="fas fa-xmark"></i></button>
                    <input placeholder="Portal Label (e.g. Netbanking)" value={item.label} onChange={e => { const items = [...editingVault.items!]; items[i].label = e.target.value; setEditingVault({...editingVault, items}); }} className="w-full px-5 py-3 bg-white rounded-xl border-0 text-xs font-bold" />
                    <div className="grid grid-cols-2 gap-3">
                      <input placeholder="Username / ID" value={item.user} onChange={e => { const items = [...editingVault.items!]; items[i].user = e.target.value; setEditingVault({...editingVault, items}); }} className="w-full px-5 py-3 bg-white rounded-xl border-0 text-xs font-bold" />
                      <input placeholder="Password" type="text" value={item.pass} onChange={e => { const items = [...editingVault.items!]; items[i].pass = e.target.value; setEditingVault({...editingVault, items}); }} className="w-full px-5 py-3 bg-white rounded-xl border-0 text-xs font-bold" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input placeholder="Sub-Password (optional)" value={item.subPass} onChange={e => { const items = [...editingVault.items!]; items[i].subPass = e.target.value; setEditingVault({...editingVault, items}); }} className="w-full px-5 py-3 bg-white rounded-xl border-0 text-xs font-bold" />
                      <input placeholder="Login Link" value={item.link} onChange={e => { const items = [...editingVault.items!]; items[i].link = e.target.value; setEditingVault({...editingVault, items}); }} className="w-full px-5 py-3 bg-white rounded-xl border-0 text-xs font-bold" />
                    </div>
                  </div>
                ))}
              </div>
           </div>
           
           <button onClick={handleSave} className="w-full py-5 bg-indigo-600 text-white font-black rounded-3xl shadow-xl mt-4 uppercase tracking-widest text-[11px]">Authorize Identity Synchronization</button>
        </div>
      </Modal>

      <Modal title="Authority Check" isOpen={isRevealModalOpen} onClose={closeReveal}>
        <div className="space-y-6 text-center py-4">
           {revealedValue ? (
             <div className="space-y-6 animate-in">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Secret Value Decrypted</p>
                <div className="relative">
                  <p className="text-3xl font-black text-slate-900 bg-slate-50 p-8 rounded-3xl border border-slate-100 break-all select-all">{revealedValue}</p>
                  <button onClick={() => { navigator.clipboard.writeText(revealedValue); showToast('Value Copied'); }} className="absolute top-4 right-4 w-10 h-10 bg-white rounded-xl shadow-sm border border-slate-100 text-indigo-500 hover:scale-110 transition-all"><i className="fas fa-copy"></i></button>
                </div>
                <button onClick={closeReveal} className="px-10 py-4 bg-slate-900 text-white font-black rounded-2xl uppercase tracking-widest text-[10px]">Secure Buffer & Close</button>
             </div>
           ) : (
             <form onSubmit={handleRevealAttempt} className="space-y-6">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-relaxed">System identity check required.<br/>Please enter your master passphrase.</p>
                <input 
                  type="password" 
                  autoFocus
                  placeholder="Verify Master Key" 
                  value={revealPassword} 
                  onChange={e => setRevealPassword(e.target.value)}
                  className="w-full px-6 py-5 bg-slate-50 border-0 rounded-2xl font-bold text-center shadow-inner" 
                />
                <button type="submit" className="w-full py-5 bg-indigo-600 text-white font-black rounded-3xl shadow-xl uppercase tracking-widest text-[11px]">Verify Authority</button>
             </form>
           )}
        </div>
      </Modal>
    </div>
  );
};

export default VaultPage;

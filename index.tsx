
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { AppData, AccountType } from './types';
import MayaAssistant from './components/MayaAssistant';

// Page Imports
import Dashboard from './pages/Dashboard';
import VaultPage from './pages/CredentialsPage';
import JournalPage from './pages/JournalPage';
import SystemPage from './pages/SystemPage';
import TaskPage from './pages/TaskPage';
import LedgerPage from './pages/TransactionsPage';
import AccountsPage from './pages/AccountsPage';
import PortfolioPage from './pages/PortfolioPage';
import BudgetPage from './pages/BudgetPage';
import GoalsPage from './pages/GoalsPage';
import CalendarPage from './pages/CalendarPage';
import ReportsPage from './pages/ReportsPage';
import CategoriesPage from './pages/CategoriesPage';

const INITIAL_DATA: AppData = {
  auth: { userId: '', password: '' },
  sync: { syncId: '', autoSync: true, lastSynced: '' },
  credentials: [],
  journal: [],
  tasks: [],
  transactions: [],
  accounts: [
    {
      id: 'default-cash',
      name: 'Main Cash',
      type: AccountType.CASH,
      balance: 0,
      openingBalance: 0,
      holderName: 'AVIN MAURYA'
    }
  ],
  budgets: [],
  investments: [],
  goals: [],
  categories: {
    income: ['Salary', 'Freelance', 'Investment', 'Other'],
    expense: ['Food', 'Rent', 'Travel', 'Shopping', 'Bills', 'Other']
  },
  parties: [],
  inventory: []
};

const cryptoUtils = {
  async hash(str: string) {
    const msgUint8 = new TextEncoder().encode(str + "avin_maurya_v2");
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 24);
  }
};

const App: React.FC = () => {
  const [data, setData] = useState<AppData>(INITIAL_DATA);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  
  const [globalSearch, setGlobalSearch] = useState('');
  const [globalDateRange, setGlobalDateRange] = useState({ start: '', end: '' });

  const loginFileInputRef = useRef<HTMLInputElement>(null);

  // Restore session
  useEffect(() => {
    const saved = localStorage.getItem('avin_maurya_v2_data');
    const session = localStorage.getItem('avin_maurya_v2_session');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.auth?.userId) {
          setData(parsed);
          // If session was active, keep logged in
          if (session === 'true') setIsLoggedIn(true);
        }
      } catch (e) { console.error(e); }
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const persist = useCallback((newData: AppData) => {
    setData(newData);
    localStorage.setItem('avin_maurya_v2_data', JSON.stringify(newData));
  }, []);

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.setItem('avin_maurya_v2_session', 'false');
    showToast('System Locked');
  };

  const handleImportVault = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        const appData = imported.payload || imported;
        if (appData.auth?.userId) {
          setData(appData);
          localStorage.setItem('avin_maurya_v2_data', JSON.stringify(appData));
          localStorage.setItem('avin_maurya_v2_session', 'true');
          setIsLoggedIn(true);
          showToast('Node Synchronized & Logged In');
        }
      } catch (err) {
        showToast('Invalid Data Package');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAuthorize = async (uid: string, pass: string) => {
    if (authMode === 'signin') {
      if (data.auth.userId === uid && data.auth.password === pass) {
        localStorage.setItem('avin_maurya_v2_session', 'true');
        setIsLoggedIn(true);
        showToast('System Authorized');
      } else {
        showToast('Authentication Failed');
      }
    } else {
      const derivedId = await cryptoUtils.hash(uid + pass);
      const newData = { ...INITIAL_DATA, auth: { userId: uid, password: pass }, sync: { ...INITIAL_DATA.sync, syncId: derivedId } };
      persist(newData);
      localStorage.setItem('avin_maurya_v2_session', 'true');
      setIsLoggedIn(true);
      showToast('Identity Created');
    }
  };

  const renderPage = () => {
    const props = { 
      data, 
      onSave: persist, 
      showToast,
      search: globalSearch,
      setSearch: setGlobalSearch,
      dateRange: globalDateRange,
      setDateRange: setGlobalDateRange
    };
    
    switch (currentPage) {
      case 'dashboard': return <Dashboard data={data} onNavigate={setCurrentPage} />;
      case 'reports': return <ReportsPage {...props} />;
      case 'tasks': return <TaskPage {...props} />;
      case 'ledger': return <LedgerPage {...props} />;
      case 'accounts': return <AccountsPage {...props} />;
      case 'portfolio': return <PortfolioPage {...props} />;
      case 'budget': return <BudgetPage {...props} />;
      case 'goals': return <GoalsPage {...props} />;
      case 'calendar': return <CalendarPage {...props} />;
      case 'vault': return <VaultPage {...props} />;
      case 'journal': return <JournalPage {...props} />;
      case 'categories': return <CategoriesPage {...props} />;
      case 'system': return <SystemPage {...props} />;
      case 'maya': return (
        <div className="flex items-center justify-center h-[70vh] text-center px-10">
          <div className="space-y-6">
            <div className="w-24 h-24 bg-rose-500 rounded-full flex items-center justify-center text-white text-4xl mx-auto shadow-2xl animate-pulse"><i className="fas fa-heart"></i></div>
            <h2 className="text-3xl font-black text-slate-900 uppercase">Maya Hub</h2>
            <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest max-w-sm mx-auto">
              Maya is your core assistant. Click the small floating heart to begin an encrypted session.
            </p>
          </div>
        </div>
      );
      default: return <Dashboard data={data} onNavigate={setCurrentPage} />;
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-900 overflow-hidden relative">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-50/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-500/10 blur-[120px] rounded-full"></div>
        <div className="w-full max-w-md bg-white rounded-[3rem] shadow-2xl p-12 relative z-10 border border-slate-100">
          <div className="text-center mb-10">
            <div className="w-20 h-20 bg-indigo-600 text-white rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-xl shadow-indigo-100">
              <i className="fas fa-fingerprint"></i>
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase">AVIN MAURYA</h1>
          </div>
          <div className="flex bg-slate-100 p-1.5 rounded-2xl mb-8">
            <button onClick={() => setAuthMode('signin')} className={`flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${authMode === 'signin' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}>Authorize</button>
            <button onClick={() => setAuthMode('signup')} className={`flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${authMode === 'signup' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}>Register</button>
          </div>
          <form onSubmit={(e: any) => { e.preventDefault(); handleAuthorize(e.target.uid.value, e.target.pass.value); }} className="space-y-6">
            <input name="uid" type="text" className="w-full px-6 py-4 bg-slate-50 border-0 rounded-2xl font-bold" placeholder="UserID" required />
            <input name="pass" type="password" className="w-full px-6 py-4 bg-slate-50 border-0 rounded-2xl font-bold" placeholder="••••••••" required />
            <button type="submit" className="w-full py-5 bg-indigo-600 text-white font-black rounded-2xl uppercase tracking-widest text-[11px]">Verify Authority</button>
          </form>
          <div className="mt-8 text-center pt-8 border-t border-slate-50">
            <button onClick={() => loginFileInputRef.current?.click()} className="text-[10px] font-black text-indigo-500 uppercase tracking-widest flex items-center justify-center gap-2 mx-auto">
              <i className="fas fa-file-shield"></i> Restore Node
            </button>
            <input ref={loginFileInputRef} type="file" accept=".avindata,.json" onChange={handleImportVault} className="hidden" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className={`fixed top-0 left-0 h-full w-72 bg-white border-r border-slate-100 z-50 transition-transform md:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full overflow-hidden">
          <div className="p-8 flex items-center gap-3 flex-shrink-0">
            <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center text-xl shadow-lg shadow-indigo-200"><i className="fas fa-cube"></i></div>
            <span className="font-black text-xl tracking-tighter text-slate-900 uppercase">AVIN MAURYA</span>
          </div>
          <nav className="flex-1 px-4 space-y-1 overflow-y-auto no-scrollbar pb-6">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: 'fa-house' },
              { id: 'reports', label: 'Reports', icon: 'fa-chart-line text-indigo-600' },
              { id: 'maya', label: 'Maya (AI)', icon: 'fa-heart text-rose-500' },
              { id: 'tasks', label: 'Tasks', icon: 'fa-check-double text-emerald-500' },
              { id: 'ledger', label: 'Financials', icon: 'fa-list-ul text-indigo-500' },
              { id: 'accounts', label: 'Capital', icon: 'fa-building-columns text-slate-500' },
              { id: 'vault', label: 'Secure Vault', icon: 'fa-key text-amber-600' },
              { id: 'portfolio', label: 'Portfolio', icon: 'fa-chart-pie text-emerald-600' },
              { id: 'budget', label: 'Budget', icon: 'fa-piggy-bank text-rose-400' },
              { id: 'goals', label: 'Goals', icon: 'fa-bullseye text-amber-500' },
              { id: 'calendar', label: 'Calendar', icon: 'fa-calendar-days text-indigo-400' },
              { id: 'journal', label: 'Journal', icon: 'fa-book' },
              { id: 'categories', label: 'Categories', icon: 'fa-tags text-slate-400' },
              { id: 'system', label: 'System Node', icon: 'fa-gear' },
            ].map(item => (
              <button 
                key={item.id} 
                onClick={() => { setCurrentPage(item.id); setIsSidebarOpen(false); }} 
                className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl transition-all duration-300 ${currentPage === item.id ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-100 font-bold translate-x-1' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/50'}`}
              >
                <i className={`fas ${item.icon} w-5 text-center`}></i>
                <span className="text-span text-[10px] uppercase tracking-[0.2em] font-black">{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="p-4 border-t border-slate-50">
            <button onClick={handleLogout} className="w-full flex items-center gap-4 px-6 py-4 rounded-2xl text-rose-500 hover:bg-rose-50 transition-all">
              <i className="fas fa-right-from-bracket w-5 text-center"></i>
              <span className="text-[10px] uppercase tracking-[0.2em] font-black">Secure Exit</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 md:ml-72 p-6 md:p-12 w-full max-w-[1600px] mx-auto overflow-x-hidden">
        {renderPage()}
      </main>

      <MayaAssistant 
        data={data} 
        onSave={persist} 
        showToast={showToast} 
        onNavigate={setCurrentPage} 
        setSearch={setGlobalSearch}
        setDateRange={setGlobalDateRange}
        isLoggedIn={isLoggedIn}
      />

      {toast && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-10 py-5 rounded-[2rem] shadow-2xl z-[200] animate-in flex items-center gap-4 border border-white/10">
          <i className="fas fa-check-circle text-emerald-400"></i>
          <span className="text-[10px] font-black uppercase tracking-[0.2em]">{toast}</span>
        </div>
      )}

      <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="md:hidden fixed bottom-8 right-8 w-16 h-16 bg-indigo-600 shadow-2xl shadow-indigo-200 rounded-full flex items-center justify-center z-[100] text-white text-xl">
        <i className={`fas ${isSidebarOpen ? 'fa-xmark' : 'fa-bars-staggered'}`}></i>
      </button>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);

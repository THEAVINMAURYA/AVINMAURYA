
import React, { useMemo, useState } from 'react';
import { AppData, TransactionType } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area 
} from 'recharts';

const INCOME_COLORS = ['#10b981', '#34d399', '#059669', '#6ee7b7', '#047857'];
const EXPENSE_COLORS = ['#ef4444', '#f87171', '#b91c1c', '#fca5a5', '#991b1b'];

interface ReportsPageProps {
  data: AppData;
  showToast: (m: string) => void;
  dateRange: { start: string, end: string };
  setDateRange: (range: { start: string, end: string }) => void;
}

const ReportsPage: React.FC<ReportsPageProps> = ({ data, showToast, dateRange, setDateRange }) => {
  const [timeRange, setTimeRange] = useState<'30' | '90' | 'all' | 'custom'>('30');
  const [distributionView, setDistributionView] = useState<'income' | 'expense'>('expense');

  const filteredTransactions = useMemo(() => {
    let txs = data.transactions;
    
    if (timeRange === 'custom') {
      if (dateRange.start) txs = txs.filter(t => t.date >= dateRange.start);
      if (dateRange.end) txs = txs.filter(t => t.date <= dateRange.end);
      return txs;
    }

    if (timeRange === 'all') return txs;
    
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - parseInt(timeRange));
    const cutoffStr = cutoff.toISOString().split('T')[0];
    return txs.filter(t => t.date >= cutoffStr);
  }, [data.transactions, timeRange, dateRange]);

  const expenseByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    filteredTransactions.filter(t => t.type === TransactionType.EXPENSE || t.type === TransactionType.PURCHASE).forEach(t => {
      map[t.category] = (map[t.category] || 0) + t.amount;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filteredTransactions]);

  const incomeByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    filteredTransactions.filter(t => t.type === TransactionType.INCOME || t.type === TransactionType.SALE).forEach(t => {
      map[t.category] = (map[t.category] || 0) + t.amount;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filteredTransactions]);

  const trendData = useMemo(() => {
    const map: Record<string, { income: number; expense: number }> = {};
    filteredTransactions.forEach(t => {
      const date = t.date;
      if (!map[date]) map[date] = { income: 0, expense: 0 };
      if (t.type === TransactionType.INCOME || t.type === TransactionType.SALE) map[date].income += t.amount;
      else map[date].expense += t.amount;
    });
    return Object.entries(map).map(([date, vals]) => ({ date, ...vals })).sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredTransactions]);

  const stats = useMemo(() => {
    const income = filteredTransactions.filter(t => t.type === TransactionType.INCOME || t.type === TransactionType.SALE).reduce((s, t) => s + t.amount, 0);
    const expense = filteredTransactions.filter(t => t.type === TransactionType.EXPENSE || t.type === TransactionType.PURCHASE).reduce((s, t) => s + t.amount, 0);
    return { income, expense, balance: income - expense };
  }, [filteredTransactions]);

  const activeDistributionData = distributionView === 'income' ? incomeByCategory : expenseByCategory;
  const activeColors = distributionView === 'income' ? INCOME_COLORS : EXPENSE_COLORS;

  return (
    <div className="space-y-10 animate-in pb-20">
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase">Insights & Reports</h1>
          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1">Sovereign Split Analytics Engine</p>
        </div>
        
        <div className="flex flex-col md:flex-row items-center gap-4">
          {timeRange === 'custom' && (
            <div className="flex gap-2 items-center bg-white p-2 rounded-2xl border border-slate-100 shadow-sm animate-in">
              <input 
                type="date" 
                value={dateRange.start} 
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className="bg-slate-50 px-4 py-2 rounded-xl text-[10px] font-black uppercase border-0 outline-none"
              />
              <span className="text-slate-300 font-black text-[10px]">TO</span>
              <input 
                type="date" 
                value={dateRange.end} 
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className="bg-slate-50 px-4 py-2 rounded-xl text-[10px] font-black uppercase border-0 outline-none"
              />
            </div>
          )}
          
          <div className="flex bg-white border border-slate-100 p-1 rounded-2xl shadow-sm">
            {[
              { id: '30', label: '30D' },
              { id: '90', label: '90D' },
              { id: 'all', label: 'ALL' },
              { id: 'custom', label: 'CUSTOM' }
            ].map(r => (
              <button 
                key={r.id} 
                onClick={() => setTimeRange(r.id as any)}
                className={`px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${timeRange === r.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm border-l-4 border-l-emerald-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Inflow</p>
          <p className="text-3xl font-black text-emerald-500">₹{stats.income.toLocaleString()}</p>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm border-l-4 border-l-rose-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Outflow</p>
          <p className="text-3xl font-black text-rose-500">₹{stats.expense.toLocaleString()}</p>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm border-l-4 border-l-indigo-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Net Efficiency</p>
          <p className={`text-3xl font-black ${stats.balance >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>₹{stats.balance.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Trend Area Chart */}
        <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm flex flex-col h-[500px]">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-8 flex items-center gap-3">
             <i className="fas fa-chart-line text-indigo-500"></i> Temporal Flow Dynamics
          </h3>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorInc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" hide />
                <YAxis hide />
                <Tooltip 
                   contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', fontWeight: 'bold' }} 
                />
                <Area type="monotone" dataKey="income" stroke="#10b981" fillOpacity={1} fill="url(#colorInc)" strokeWidth={3} />
                <Area type="monotone" dataKey="expense" stroke="#ef4444" fillOpacity={1} fill="url(#colorExp)" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Distribution Toggle Chart */}
        <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm flex flex-col h-[500px]">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-3">
               <i className={`fas fa-circle-nodes ${distributionView === 'income' ? 'text-emerald-500' : 'text-rose-500'}`}></i> 
               {distributionView === 'income' ? 'Inflow Nodes' : 'Outflow Channels'}
            </h3>
            <div className="flex bg-slate-100 p-1 rounded-xl">
               <button 
                onClick={() => setDistributionView('income')}
                className={`px-4 py-2 rounded-lg text-[9px] font-black uppercase tracking-tighter transition-all ${distributionView === 'income' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-400'}`}
               >Inflow</button>
               <button 
                onClick={() => setDistributionView('expense')}
                className={`px-4 py-2 rounded-lg text-[9px] font-black uppercase tracking-tighter transition-all ${distributionView === 'expense' ? 'bg-rose-500 text-white shadow-sm' : 'text-slate-400'}`}
               >Outflow</button>
            </div>
          </div>
          <div className="flex-1 min-h-0 flex flex-col md:flex-row items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeDistributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={120}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {activeDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={activeColors[index % activeColors.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="w-full md:w-1/3 space-y-3 px-4">
               {activeDistributionData.slice(0, 5).map((cat, idx) => (
                 <div key={cat.name} className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: activeColors[idx % activeColors.length] }}></div>
                    <span className="text-[10px] font-bold text-slate-500 truncate uppercase">{cat.name}</span>
                 </div>
               ))}
            </div>
          </div>
        </div>
      </div>

      {/* Split Detailed Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Income Sources List */}
        <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-10 h-10 bg-emerald-50 text-emerald-500 rounded-xl flex items-center justify-center">
              <i className="fas fa-arrow-down-long"></i>
            </div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Revenue Matrix</h3>
          </div>
          <div className="space-y-4">
             {incomeByCategory.map((cat, idx) => {
               const pct = stats.income > 0 ? (cat.value / stats.income) * 100 : 0;
               return (
                 <div key={cat.name} className="flex items-center gap-6 group hover:bg-emerald-50/30 p-2 rounded-2xl transition-all border border-transparent hover:border-emerald-100">
                   <div className="w-32 text-[10px] font-black text-slate-400 uppercase tracking-widest truncate">{cat.name}</div>
                   <div className="flex-1 h-2 bg-slate-50 rounded-full overflow-hidden border border-slate-100">
                      <div className="h-full bg-emerald-500 rounded-full transition-all duration-1000" style={{ width: `${pct}%` }}></div>
                   </div>
                   <div className="w-24 text-right font-black text-xs text-emerald-600">₹{cat.value.toLocaleString()}</div>
                 </div>
               );
             })}
             {incomeByCategory.length === 0 && (
                <div className="py-10 text-center text-slate-200 uppercase font-black tracking-widest text-[10px]">No revenue nodes found</div>
             )}
          </div>
        </div>

        {/* Expense Channels List */}
        <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-10 h-10 bg-rose-50 text-rose-500 rounded-xl flex items-center justify-center">
              <i className="fas fa-arrow-up-long"></i>
            </div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Expenditure Matrix</h3>
          </div>
          <div className="space-y-4">
             {expenseByCategory.map((cat, idx) => {
               const pct = stats.expense > 0 ? (cat.value / stats.expense) * 100 : 0;
               return (
                 <div key={cat.name} className="flex items-center gap-6 group hover:bg-rose-50/30 p-2 rounded-2xl transition-all border border-transparent hover:border-rose-100">
                   <div className="w-32 text-[10px] font-black text-slate-400 uppercase tracking-widest truncate">{cat.name}</div>
                   <div className="flex-1 h-2 bg-slate-50 rounded-full overflow-hidden border border-slate-100">
                      <div className="h-full bg-rose-500 rounded-full transition-all duration-1000" style={{ width: `${pct}%` }}></div>
                   </div>
                   <div className="w-24 text-right font-black text-xs text-rose-600">₹{cat.value.toLocaleString()}</div>
                 </div>
               );
             })}
             {expenseByCategory.length === 0 && (
                <div className="py-10 text-center text-slate-200 uppercase font-black tracking-widest text-[10px]">No expense nodes found</div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;

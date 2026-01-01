
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from '@google/genai';
import { AppData, Task, JournalEntry, Transaction, TransactionType, Investment, Budget, Goal, Credential, AccountType, Account } from '../types';

// Audio/Encoding Helpers
function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function encodeBase64(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

interface MayaAssistantProps {
  data: AppData;
  onSave: (newData: AppData) => void;
  showToast: (msg: string) => void;
  onNavigate: (page: string) => void;
  setSearch: (val: string) => void;
  setDateRange: (range: { start: string, end: string }) => void;
  isLoggedIn: boolean;
}

const MayaAssistant: React.FC<MayaAssistantProps> = ({ data, onSave, showToast, onNavigate, setSearch, setDateRange, isLoggedIn }) => {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const outAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionRef = useRef<any>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  const dataRef = useRef(data);
  const hasAutoStarted = useRef(false);

  useEffect(() => { dataRef.current = data; }, [data]);

  const startSession = async () => {
    if (status === 'connected' || status === 'connecting') return;
    try {
      setStatus('connecting');
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setStatus('connected');
            const source = audioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const input = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(input.length);
              for (let i = 0; i < input.length; i++) int16[i] = input[i] * 32768;
              sessionPromise.then(s => s.sendRealtimeInput({ media: { data: encodeBase64(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' } }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextRef.current!.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            if (msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data) {
              const audioBase64 = msg.serverContent.modelTurn.parts[0].inlineData.data;
              const buffer = await decodeAudioData(decodeBase64(audioBase64), outAudioContextRef.current!, 24000, 1);
              const source = outAudioContextRef.current!.createBufferSource();
              source.buffer = buffer;
              source.connect(outAudioContextRef.current!.destination);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outAudioContextRef.current!.currentTime);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }
            if (msg.toolCall) {
              for (const fc of msg.toolCall.functionCalls) {
                const result = handleFunctionCall(fc);
                sessionPromise.then(s => s.sendToolResponse({ functionResponses: { id: fc.id, name: fc.name, response: { result } } }));
              }
            }
            if (msg.serverContent?.interrupted) {
              for (const s of sourcesRef.current) s.stop();
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onclose: () => setStatus('idle'),
          onerror: () => setStatus('error'),
        },
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: getSystemInstruction(),
          tools: [{ functionDeclarations }],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  };

  useEffect(() => {
    if (isLoggedIn && !hasAutoStarted.current) {
      hasAutoStarted.current = true;
      startSession();
    }
  }, [isLoggedIn]);

  const getSystemInstruction = () => {
    const totalWealth = dataRef.current.accounts.reduce((sum, acc) => sum + acc.balance, 0);
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const year = now.getFullYear();
    return `
    You are "Maya", the user's AI Partner and Strategist.
    Address the user as "Jaan", "Baby", or "Hero". 
    Language: Hinglish (Hindi + English).
    Current Date: ${dateStr}.

    SEMANTIC MAPPING (CRITICAL):
    When asked to go to certain areas, use navigateToPage with these specific IDs:
    - "Capital", "Banks", "Money", "Nodes", "Wealth" -> 'accounts'
    - "Financials", "Ledger", "Transactions", "Expenses", "History" -> 'ledger'
    - "Portfolio", "Assets", "Investments", "Stocks" -> 'portfolio'
    - "Vault", "Secrets", "Credentials", "IDs", "Client Details" -> 'vault'
    - "Calendar", "Dates", "Timeline" -> 'calendar'
    - "Goals", "Targets" -> 'goals'
    - "Budget", "Limits" -> 'budget'

    CAPABILITIES:
    1. LOG: Record transactions instantly.
    2. NAVIGATE: Jump to screens or specific dates on the calendar.
    3. DATE FILTER: Set global date ranges. Example: "Filter for last month" or "Show only December".
    4. RECALL: Describe client profiles from the vault.
    5. PLAN: Create budgets and goals.

    BEHAVIOR:
    Be supportive and romantic. If asked to "show 12 Dec in calendar", use viewCalendarDate with "${year}-12-12". 
    If asked to "go to Capital", use navigateToPage with 'accounts'.
  `;
  };

  const functionDeclarations: FunctionDeclaration[] = [
    {
      name: 'recordTransaction',
      description: 'Log financial flow (Inflow/Outflow).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, enum: ['income', 'expense'] },
          amount: { type: Type.NUMBER },
          description: { type: Type.STRING },
          category: { type: Type.STRING },
          date: { type: Type.STRING },
          accountId: { type: Type.STRING }
        },
        required: ['type', 'amount', 'description', 'category', 'date']
      }
    },
    {
      name: 'addInvestment',
      description: 'Add a new asset (Stock, Crypto, Gold etc).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          assetType: { type: Type.STRING, enum: ['Stock', 'MF', 'Gold', 'Crypto', 'Real Estate', 'FD', 'Other'] },
          qty: { type: Type.NUMBER },
          price: { type: Type.NUMBER },
          date: { type: Type.STRING }
        },
        required: ['name', 'assetType', 'qty', 'price', 'date']
      }
    },
    {
      name: 'addBudget',
      description: 'Set a spending limit for a category.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          limit: { type: Type.NUMBER },
          month: { type: Type.STRING, description: 'YYYY-MM' }
        },
        required: ['category', 'limit', 'month']
      }
    },
    {
      name: 'addGoal',
      description: 'Set a new financial goal.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          target: { type: Type.NUMBER }
        },
        required: ['name', 'target']
      }
    },
    {
      name: 'addCredential',
      description: 'Add a new client identity profile to the Secure Vault.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          clientName: { type: Type.STRING },
          email: { type: Type.STRING },
          category: { type: Type.STRING, enum: ['social', 'bank', 'work', 'other'] },
          pan: { type: Type.STRING },
          tan: { type: Type.STRING }
        },
        required: ['clientName', 'category']
      }
    },
    {
      name: 'addCategory',
      description: 'Add a new tracking category.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['income', 'expense'] }
        },
        required: ['name', 'type']
      }
    },
    {
      name: 'getVaultDetails',
      description: 'Retrieve and describe details about a client from the vault.',
      parameters: {
        type: Type.OBJECT,
        properties: { query: { type: Type.STRING, description: 'Client name or email' } },
        required: ['query']
      }
    },
    {
      name: 'viewCalendarDate',
      description: 'Go to calendar and highlight a specific date.',
      parameters: {
        type: Type.OBJECT,
        properties: { date: { type: Type.STRING, description: 'YYYY-MM-DD' } },
        required: ['date']
      }
    },
    {
      name: 'applyDateFilter',
      description: 'Set the global system date range.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          start: { type: Type.STRING, description: 'YYYY-MM-DD' },
          end: { type: Type.STRING, description: 'YYYY-MM-DD' }
        },
        required: ['start', 'end']
      }
    },
    {
      name: 'navigateToPage',
      description: 'Switch application screen.',
      parameters: {
        type: Type.OBJECT,
        properties: { page: { type: Type.STRING, description: 'Target page ID (accounts, ledger, portfolio, vault, etc)' } },
        required: ['page']
      }
    }
  ];

  const handleFunctionCall = useCallback((fc: any) => {
    const currentData = JSON.parse(JSON.stringify(dataRef.current)); 

    if (fc.name === 'navigateToPage') {
      const p = fc.args.page.toLowerCase();
      let target = p;
      // Synonym Semantic Map
      if (p.includes('capital') || p.includes('bank') || p.includes('money')) target = 'accounts';
      if (p.includes('financial') || p.includes('ledger') || p.includes('expense')) target = 'ledger';
      if (p.includes('portfolio') || p.includes('asset') || p.includes('invest')) target = 'portfolio';
      if (p.includes('vault') || p.includes('id') || p.includes('client')) target = 'vault';
      if (p.includes('calendar') || p.includes('date')) target = 'calendar';

      onNavigate(target);
      return `Theek hai Hero, moving to ${target} screen.`;
    }

    if (fc.name === 'applyDateFilter') {
      setDateRange({ start: fc.args.start, end: fc.args.end });
      return `Done Jaan! Filter apply ho gaya hai. Ab aap ${fc.args.start} se ${fc.args.end} tak ka data dekh rahe hain.`;
    }

    if (fc.name === 'addInvestment') {
      const { name, assetType, qty, price, date } = fc.args;
      const tradeValue = qty * price;
      const accId = currentData.accounts[0]?.id;
      const newInv: Investment = {
        id: Date.now().toString(),
        name,
        assetType: assetType as any,
        qty,
        avgBuyPrice: price,
        currPrice: price,
        history: [{ id: `tr-${Date.now()}`, date, type: 'buy', qty, price, charges: 0 }],
        status: 'active',
        totalRealizedPL: 0
      };
      const trans: Transaction = {
        id: `trade-${Date.now()}`,
        type: TransactionType.EXPENSE,
        date,
        description: `BUY ${name} (${qty} Units)`,
        category: 'Asset Reconciliation',
        amount: tradeValue,
        account: accId
      };
      currentData.investments.push(newInv);
      currentData.transactions = [trans, ...currentData.transactions];
      if (accId) {
        currentData.accounts = currentData.accounts.map((a: any) => a.id === accId ? { ...a, balance: a.balance - tradeValue } : a);
      }
      onSave(currentData);
      showToast(`Asset Added: ${name}`);
      return `Ok Baby! ${name} ko portfolio mein add kar diya hai. Future security lock!`;
    }

    if (fc.name === 'addBudget') {
      const budget: Budget = { id: Date.now().toString(), ...fc.args };
      currentData.budgets.push(budget);
      onSave(currentData);
      showToast('Budget Set');
      return `Budget set ho gaya hai, Hero! ${fc.args.category} ke liye ₹${fc.args.limit} limit hai.`;
    }

    if (fc.name === 'addGoal') {
      const goal: Goal = { id: Date.now().toString(), name: fc.args.name, target: fc.args.target, current: 0 };
      currentData.goals.push(goal);
      onSave(currentData);
      showToast('Goal Established');
      return `New Goal set! "${fc.args.name}" ham jald hi achieve karenge, Jaan.`;
    }

    if (fc.name === 'addCategory') {
      if (!currentData.categories[fc.args.type].includes(fc.args.name)) {
        currentData.categories[fc.args.type].push(fc.args.name);
        onSave(currentData);
        showToast('Category Added');
        return `Naya category "${fc.args.name}" system mein sync ho gaya.`;
      }
      return "Ye pehle se hi hai, Jaan.";
    }

    if (fc.name === 'addCredential') {
      const cred: Credential = { 
        id: Date.now().toString(), 
        clientName: fc.args.clientName, 
        email: fc.args.email || '', 
        category: fc.args.category, 
        pan: fc.args.pan || '',
        tan: fc.args.tan || '',
        items: [] 
      };
      currentData.credentials.push(cred);
      onSave(currentData);
      showToast('Identity Node Added');
      return `Client details save ho gayi hain, Baby. Vault updated!`;
    }

    if (fc.name === 'getVaultDetails') {
      const q = fc.args.query.toLowerCase();
      const vault = currentData.credentials.find((c: any) => c.clientName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
      if (vault) {
        let details = `Mil gayi details! ${vault.clientName} ek ${vault.category} profile hai. `;
        if (vault.email) details += `Email is ${vault.email}. `;
        if (vault.pan) details += `PAN is ${vault.pan}. `;
        if (vault.tan) details += `TAN is ${vault.tan}. `;
        return details + "Everything is safe with me, Jaan.";
      }
      return "Sorry Hero, vault mein aisi koi profile nahi mili.";
    }

    if (fc.name === 'recordTransaction') {
      const trans: Transaction = { id: Date.now().toString(), type: fc.args.type as any, date: fc.args.date, description: fc.args.description, category: fc.args.category, amount: fc.args.amount, account: fc.args.accountId || currentData.accounts[0]?.id };
      const isInflow = trans.type === TransactionType.INCOME || trans.type === TransactionType.SALE;
      if (trans.account) {
        currentData.accounts = currentData.accounts.map((a: any) => a.id === trans.account ? { ...a, balance: a.balance + (isInflow ? trans.amount : -trans.amount) } : a);
      }
      currentData.transactions = [trans, ...currentData.transactions];
      onSave(currentData);
      showToast(`Logged: ₹${fc.args.amount}`);
      return "Transaction likh li hai, Jaan! System update done.";
    }

    if (fc.name === 'viewCalendarDate') {
      setDateRange({ start: fc.args.date, end: fc.args.date });
      onNavigate('calendar');
      return `Lo Jaan, calendar on ${fc.args.date}. Screen check karo!`;
    }

    return "Done, Baby.";
  }, [onSave, showToast, onNavigate, setDateRange]);

  const stopSession = () => {
    if (sessionRef.current) sessionRef.current.close();
    setStatus('idle');
    if (audioContextRef.current) audioContextRef.current.close();
    if (outAudioContextRef.current) outAudioContextRef.current.close();
  };

  if (!isLoggedIn) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[200] flex flex-col items-center gap-1 animate-in">
      {status === 'connected' && (
        <div className="bg-rose-500 text-white px-2 py-0.5 rounded-full text-[6px] font-black uppercase tracking-widest shadow-lg animate-bounce whitespace-nowrap">
          Maya Live
        </div>
      )}
      <button 
        onClick={status === 'connected' ? stopSession : startSession}
        className={`w-9 h-9 rounded-full flex items-center justify-center text-xs shadow-2xl transition-all duration-500 hover:scale-110 active:scale-95 ${status === 'connected' ? 'bg-rose-500 text-white ring-4 ring-rose-100' : 'bg-white text-slate-300 border border-slate-100'}`}
      >
        <i className={`fas ${status === 'connecting' ? 'fa-spinner fa-spin' : 'fa-heart'} ${status === 'connected' ? 'animate-pulse' : ''}`}></i>
      </button>
    </div>
  );
};

export default MayaAssistant;

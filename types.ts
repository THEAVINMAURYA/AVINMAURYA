
export interface JournalEntry {
  id: string;
  date: string;
  title: string;
  content: string;
  photos: string[];
}

export interface CredentialItem {
  label: string;
  user: string;
  pass: string;
  subPass?: string;
  link: string;
}

export interface Credential {
  id: string;
  clientName: string;
  email: string;
  phone?: string;
  address?: string;
  pan?: string;
  tan?: string;
  category: 'social' | 'bank' | 'work' | 'other';
  items: CredentialItem[];
}

export interface Task {
  id: string;
  content: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
}

export enum TransactionType {
  INCOME = 'income',
  EXPENSE = 'expense',
  SALE = 'sale',
  PURCHASE = 'purchase'
}

export interface Transaction {
  id: string;
  type: TransactionType;
  date: string;
  description: string;
  category: string;
  amount: number;
  account?: string;
  notes?: string;
  partyId?: string;
  inventoryItems?: { itemId: string; qty: number; price: number }[];
}

export enum AccountType {
  BANK = 'Bank',
  CASH = 'Cash',
  LOAN = 'Loan'
}

export interface Account {
  id: string;
  name: string;
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
  branch?: string;
  holderName?: string;
  balance: number;
  openingBalance: number;
  type: AccountType;
}

export interface Budget {
  id: string;
  month: string;
  category: string;
  limit: number;
}

export interface InvestmentTrade {
  id: string;
  date: string;
  type: 'buy' | 'sell';
  qty: number;
  price: number;
  charges: number;
}

export interface Investment {
  id: string;
  name: string;
  assetType: 'Stock' | 'MF' | 'Gold' | 'Crypto' | 'Real Estate' | 'FD' | 'Other';
  qty: number;
  avgBuyPrice: number;
  currPrice: number;
  history: InvestmentTrade[];
  status: 'active' | 'closed';
  totalRealizedPL: number;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  current: number;
}

export enum PartyType {
  VENDOR = 'Vendor',
  CUSTOMER = 'Customer'
}

export interface Party {
  id: string;
  name: string;
  type: PartyType;
  phone?: string;
  email?: string;
  openingBalance: number;
  currentBalance: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
}

export interface AppData {
  auth: { userId: string; password: string };
  sync: {
    syncId: string;
    autoSync: boolean;
    lastSynced: string;
  };
  credentials: Credential[];
  journal: JournalEntry[];
  tasks: Task[];
  transactions: Transaction[];
  accounts: Account[];
  budgets: Budget[];
  investments: Investment[];
  goals: Goal[];
  categories: {
    income: string[];
    expense: string[];
  };
  parties: Party[];
  inventory: InventoryItem[];
}

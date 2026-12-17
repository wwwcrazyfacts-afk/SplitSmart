export const SUPPORTED_CURRENCIES = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', locale: 'en-IN', decimals: 2 },
  { code: 'USD', name: 'US Dollar', symbol: '$', locale: 'en-US', decimals: 2 },
  { code: 'EUR', name: 'Euro', symbol: '€', locale: 'de-DE', decimals: 2 },
  { code: 'GBP', name: 'British Pound', symbol: '£', locale: 'en-GB', decimals: 2 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', locale: 'ja-JP', decimals: 0 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', locale: 'en-AU', decimals: 2 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', locale: 'en-CA', decimals: 2 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', locale: 'en-SG', decimals: 2 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED', locale: 'en-AE', decimals: 2 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', locale: 'th-TH', decimals: 2 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', locale: 'de-CH', decimals: 2 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', locale: 'en-MY', decimals: 2 },
] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number]['code'];

export const SUPPORTED_CURRENCY_CODES: CurrencyCode[] = SUPPORTED_CURRENCIES.map((c) => c.code);

export const EXPENSE_CATEGORIES = [
  'Food',
  'Transportation',
  'Accommodation',
  'Shopping',
  'Entertainment',
  'Education',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type SplitType = 'equal' | 'custom' | 'percentage';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LENGTH: 128,
  MAX_DISPLAY_NAME: 80,
  MAX_EMAIL: 120,
  MAX_UNIVERSITY: 120,
  MAX_GROUP_NAME: 80,
  MAX_GROUP_DESC: 280,
  MAX_GROUP_MEMBERS: 25,
  MAX_EXPENSE_DESC: 160,
  MAX_EXPENSE_NOTES: 300,
  MAX_RECEIPT_NAME: 160,
  MAX_SETTLEMENT_NOTE: 200,
  MAX_AMOUNT: 10000000,
  MAX_BUDGET: 100000000,
  MAX_EXCHANGE_RATE: 100000,
} as const;

export interface NotificationPreferences {
  expenseAdded: boolean;
  settlementReminder: boolean;
  budgetAlert: boolean;
}

export type CategoryLimits = Partial<Record<ExpenseCategory, number>>;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  university?: string;
  currency: CurrencyCode;
  monthlyPersonalBudget: number;
  categoryLimits?: CategoryLimits;
  notifications?: NotificationPreferences;
  demoSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GroupMember {
  id: string;
  name: string;
  email?: string;
  role: 'admin' | 'member';
  uid?: string;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  memberUids: string[];
  members: GroupMember[];
  currency?: CurrencyCode;
  budgetLimit: number;
  categoryLimits?: CategoryLimits;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseSplit {
  memberId: string;
  memberName: string;
  amount: number;
  percentage?: number;
}

export interface Expense {
  id: string;
  groupId: string;
  description: string;
  amount: number;
  currency?: CurrencyCode;
  originalAmount?: number;
  exchangeRate?: number;
  category: ExpenseCategory;
  date: string;
  paidById: string;
  paidByName: string;
  splitType: SplitType;
  splits: ExpenseSplit[];
  receiptName?: string;
  receiptSize?: number;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Settlement {
  id: string;
  groupId: string;
  fromMemberId: string;
  fromMemberName: string;
  toMemberId: string;
  toMemberName: string;
  amount: number;
  currency?: CurrencyCode;
  settledAt: string;
  confirmedBy: string;
  status: 'completed';
  note?: string;
  createdAt?: unknown;
}

export interface MemberBalance {
  memberId: string;
  memberName: string;
  totalPaid: number;
  totalShare: number;
  settledOut: number;
  settledIn: number;
  netBalance: number;
}

export interface SuggestedTransaction {
  fromMemberId: string;
  fromMemberName: string;
  toMemberId: string;
  toMemberName: string;
  amount: number;
}

export type BudgetHealthStatus = 'healthy' | 'warning' | 'exceeded';

export interface ActivityItem {
  id: string;
  type: 'expense' | 'settlement';
  groupId: string;
  groupName: string;
  title: string;
  subtitle: string;
  amount: number;
  currency: CurrencyCode;
  date: string;
}

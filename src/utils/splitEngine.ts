import type {
  BudgetHealthStatus,
  Expense,
  ExpenseSplit,
  GroupMember,
  MemberBalance,
  Settlement,
  SuggestedTransaction,
} from '../types/splitsmart';
import { fromMinorUnits, toMinorUnits } from './currency';

export interface SplitValidationResult {
  valid: boolean;
  splits: ExpenseSplit[];
  error?: string;
}

export interface LedgerReconciliation {
  totalExpensesMinor: number;
  totalSplitsMinor: number;
  expenseSplitsMatch: boolean;
  totalCreditsMinor: number;
  totalDebitsMinor: number;
  netSumMinor: number;
  suggestedTotalMinor: number;
  reconciledZeroAfterSettlement: boolean;
  isBalanced: boolean;
  balances: MemberBalance[];
  suggestedTransactions: SuggestedTransaction[];
}

function hasDuplicateIds(ids: string[]): boolean {
  return new Set(ids).size !== ids.length;
}

/**
 * Splits an expense equally across selected participants using integer minor-unit
 * math so that the sum of individual shares always equals the exact total.
 */
export function calculateEqualSplits(
  totalAmount: number,
  participants: Pick<GroupMember, 'id' | 'name'>[]
): SplitValidationResult {
  const totalMinor = toMinorUnits(totalAmount);
  if (!Number.isFinite(totalAmount) || totalMinor <= 0) {
    return { valid: false, splits: [], error: 'Amount must be greater than zero.' };
  }
  if (participants.length === 0) {
    return { valid: false, splits: [], error: 'Select at least one participating member.' };
  }
  if (hasDuplicateIds(participants.map((p) => p.id))) {
    return { valid: false, splits: [], error: 'Duplicate participants are not allowed.' };
  }

  const count = participants.length;
  const baseShareMinor = Math.floor(totalMinor / count);
  const remainderMinor = totalMinor % count;

  const splits: ExpenseSplit[] = participants.map((member, idx) => {
    const shareMinor = baseShareMinor + (idx < remainderMinor ? 1 : 0);
    return {
      memberId: member.id,
      memberName: member.name,
      amount: fromMinorUnits(shareMinor),
    };
  });

  return { valid: true, splits };
}

/**
 * Validates custom per-member amounts so their sum equals totalAmount exactly.
 */
export function calculateCustomSplits(
  totalAmount: number,
  entries: { memberId: string; memberName: string; amount: number }[]
): SplitValidationResult {
  const totalMinor = toMinorUnits(totalAmount);
  if (!Number.isFinite(totalAmount) || totalMinor <= 0) {
    return { valid: false, splits: [], error: 'Amount must be greater than zero.' };
  }
  if (entries.length === 0) {
    return { valid: false, splits: [], error: 'Select at least one participating member.' };
  }
  if (hasDuplicateIds(entries.map((e) => e.memberId))) {
    return { valid: false, splits: [], error: 'Duplicate participants are not allowed.' };
  }

  let runningMinor = 0;
  const splits: ExpenseSplit[] = [];

  for (const entry of entries) {
    if (!Number.isFinite(entry.amount) || entry.amount < 0) {
      return {
        valid: false,
        splits: [],
        error: `Invalid amount for ${entry.memberName}.`,
      };
    }
    const shareMinor = toMinorUnits(entry.amount);
    runningMinor += shareMinor;
    splits.push({
      memberId: entry.memberId,
      memberName: entry.memberName,
      amount: fromMinorUnits(shareMinor),
    });
  }

  if (runningMinor !== totalMinor) {
    const diffMinor = totalMinor - runningMinor;
    const direction = diffMinor > 0 ? 'short' : 'over';
    return {
      valid: false,
      splits,
      error: `Custom splits are ${fromMinorUnits(Math.abs(diffMinor)).toFixed(2)} ${direction} of the total amount.`,
    };
  }

  const nonZero = splits.filter((s) => toMinorUnits(s.amount) > 0);
  if (nonZero.length === 0) {
    return { valid: false, splits: [], error: 'At least one participant must have a non-zero share.' };
  }

  return { valid: true, splits: nonZero };
}

/**
 * Splits an expense by percentages using exact integer basis points (100% = 10,000 bps)
 * and Hamilton's largest-remainder method so shares always sum to totalAmount.
 */
export function calculatePercentageSplits(
  totalAmount: number,
  entries: { memberId: string; memberName: string; percentage: number }[]
): SplitValidationResult {
  const totalMinor = toMinorUnits(totalAmount);
  if (!Number.isFinite(totalAmount) || totalMinor <= 0) {
    return { valid: false, splits: [], error: 'Amount must be greater than zero.' };
  }
  if (entries.length === 0) {
    return { valid: false, splits: [], error: 'Select at least one participating member.' };
  }
  if (hasDuplicateIds(entries.map((e) => e.memberId))) {
    return { valid: false, splits: [], error: 'Duplicate participants are not allowed.' };
  }

  let pctBasisPoints = 0;
  const parsedEntries: {
    idx: number;
    memberId: string;
    memberName: string;
    percentage: number;
    bps: number;
  }[] = [];

  for (let idx = 0; idx < entries.length; idx += 1) {
    const entry = entries[idx];
    if (!Number.isFinite(entry.percentage) || entry.percentage < 0) {
      return {
        valid: false,
        splits: [],
        error: `Invalid percentage for ${entry.memberName}.`,
      };
    }
    const bps = Math.round(Number((entry.percentage * 100).toFixed(6)));
    pctBasisPoints += bps;
    parsedEntries.push({
      idx,
      memberId: entry.memberId,
      memberName: entry.memberName,
      percentage: entry.percentage,
      bps,
    });
  }

  if (pctBasisPoints !== 10000) {
    const pctSum = (pctBasisPoints / 100).toFixed(2);
    return {
      valid: false,
      splits: [],
      error: `Percentages currently sum to ${pctSum}%. They must equal 100.00%.`,
    };
  }

  const rawAllocations = parsedEntries.map((entry) => {
    const numerator = totalMinor * entry.bps;
    const flooredMinor = Math.floor(numerator / 10000);
    const remainder = numerator % 10000;
    return {
      ...entry,
      flooredMinor,
      remainder,
    };
  });

  const allocatedSum = rawAllocations.reduce((sum, item) => sum + item.flooredMinor, 0);
  const leftoverMinor = totalMinor - allocatedSum;

  const eligibleForRemainder = rawAllocations
    .filter((item) => item.bps > 0)
    .sort((a, b) => (b.remainder !== a.remainder ? b.remainder - a.remainder : a.idx - b.idx));

  const extraMinorByIdx = new Set<number>();
  for (let i = 0; i < leftoverMinor && i < eligibleForRemainder.length; i += 1) {
    extraMinorByIdx.add(eligibleForRemainder[i].idx);
  }

  const splits: ExpenseSplit[] = rawAllocations
    .map((item) => {
      const finalMinor = item.flooredMinor + (extraMinorByIdx.has(item.idx) ? 1 : 0);
      return {
        memberId: item.memberId,
        memberName: item.memberName,
        amount: fromMinorUnits(finalMinor),
        percentage: item.percentage,
      };
    })
    .filter((s) => toMinorUnits(s.amount) > 0);

  return { valid: true, splits };
}

/**
 * Computes net balance for every member in a group from expenses and settlements.
 * Positive netBalance = should receive money. Negative netBalance = owes money.
 */
export function computeGroupBalances(
  members: GroupMember[],
  expenses: Expense[],
  settlements: Settlement[]
): MemberBalance[] {
  const map = new Map<
    string,
    {
      memberId: string;
      memberName: string;
      paidMinor: number;
      shareMinor: number;
      settledOutMinor: number;
      settledInMinor: number;
    }
  >();

  for (const m of members) {
    map.set(m.id, {
      memberId: m.id,
      memberName: m.name,
      paidMinor: 0,
      shareMinor: 0,
      settledOutMinor: 0,
      settledInMinor: 0,
    });
  }

  const ensureMember = (id: string, name: string) => {
    if (!map.has(id)) {
      map.set(id, {
        memberId: id,
        memberName: name,
        paidMinor: 0,
        shareMinor: 0,
        settledOutMinor: 0,
        settledInMinor: 0,
      });
    }
    return map.get(id)!;
  };

  for (const expense of expenses) {
    const payer = ensureMember(expense.paidById, expense.paidByName);
    payer.paidMinor += toMinorUnits(expense.amount);

    for (const split of expense.splits) {
      const participant = ensureMember(split.memberId, split.memberName);
      participant.shareMinor += toMinorUnits(split.amount);
    }
  }

  for (const settlement of settlements) {
    if (settlement.status !== 'completed') continue;
    const minor = toMinorUnits(settlement.amount);
    if (minor <= 0) continue;
    const from = ensureMember(settlement.fromMemberId, settlement.fromMemberName);
    const to = ensureMember(settlement.toMemberId, settlement.toMemberName);
    from.settledOutMinor += minor;
    to.settledInMinor += minor;
  }

  return Array.from(map.values()).map((entry) => {
    const netMinor =
      entry.paidMinor - entry.shareMinor + entry.settledOutMinor - entry.settledInMinor;
    return {
      memberId: entry.memberId,
      memberName: entry.memberName,
      totalPaid: fromMinorUnits(entry.paidMinor),
      totalShare: fromMinorUnits(entry.shareMinor),
      settledOut: fromMinorUnits(entry.settledOutMinor),
      settledIn: fromMinorUnits(entry.settledInMinor),
      netBalance: fromMinorUnits(netMinor),
    };
  });
}

/**
 * Settlement optimizer:
 * 1) Cancels exact 1-to-1 equal debtor/creditor balances first to avoid unnecessary splits.
 * 2) Applies greedy largest-debtor to largest-creditor matching on remaining balances.
 * Guarantees <= N - 1 transfers for N non-zero participants and exact minor-unit conservation.
 */
export function calculateMinimumTransactions(balances: MemberBalance[]): SuggestedTransaction[] {
  const debtors: { memberId: string; memberName: string; minor: number }[] = [];
  const creditors: { memberId: string; memberName: string; minor: number }[] = [];

  for (const b of balances) {
    const minor = toMinorUnits(b.netBalance);
    if (minor < 0) {
      debtors.push({ memberId: b.memberId, memberName: b.memberName, minor: Math.abs(minor) });
    } else if (minor > 0) {
      creditors.push({ memberId: b.memberId, memberName: b.memberName, minor });
    }
  }

  debtors.sort((a, b) => b.minor - a.minor);
  creditors.sort((a, b) => b.minor - a.minor);

  const transactions: SuggestedTransaction[] = [];

  // Pass 1: Exact 1-to-1 pair cancellation
  for (const debtor of debtors) {
    if (debtor.minor === 0) continue;
    const exactCreditor = creditors.find((c) => c.minor === debtor.minor);
    if (exactCreditor) {
      transactions.push({
        fromMemberId: debtor.memberId,
        fromMemberName: debtor.memberName,
        toMemberId: exactCreditor.memberId,
        toMemberName: exactCreditor.memberName,
        amount: fromMinorUnits(debtor.minor),
      });
      debtor.minor = 0;
      exactCreditor.minor = 0;
    }
  }

  // Pass 2: Greedy largest-to-largest matching for remaining balances
  const remDebtors = debtors.filter((d) => d.minor > 0).sort((a, b) => b.minor - a.minor);
  const remCreditors = creditors.filter((c) => c.minor > 0).sort((a, b) => b.minor - a.minor);

  let i = 0;
  let j = 0;

  while (i < remDebtors.length && j < remCreditors.length) {
    const debtor = remDebtors[i];
    const creditor = remCreditors[j];
    const transferMinor = Math.min(debtor.minor, creditor.minor);

    if (transferMinor > 0) {
      transactions.push({
        fromMemberId: debtor.memberId,
        fromMemberName: debtor.memberName,
        toMemberId: creditor.memberId,
        toMemberName: creditor.memberName,
        amount: fromMinorUnits(transferMinor),
      });
    }

    debtor.minor -= transferMinor;
    creditor.minor -= transferMinor;

    if (debtor.minor === 0) i += 1;
    if (creditor.minor === 0) j += 1;
  }

  return transactions;
}

/**
 * Full ledger reconciliation audit helper: verifies expense-split integrity,
 * total credits vs total debits, zero-sum balance invariant, and settlement closure.
 */
export function reconcileGroupLedger(
  members: GroupMember[],
  expenses: Expense[],
  settlements: Settlement[]
): LedgerReconciliation {
  let totalExpensesMinor = 0;
  let totalSplitsMinor = 0;
  let expenseSplitsMatch = true;

  for (const exp of expenses) {
    const expMinor = toMinorUnits(exp.amount);
    const splitSumMinor = exp.splits.reduce((sum, s) => sum + toMinorUnits(s.amount), 0);
    totalExpensesMinor += expMinor;
    totalSplitsMinor += splitSumMinor;
    if (expMinor !== splitSumMinor) {
      expenseSplitsMatch = false;
    }
  }

  const balances = computeGroupBalances(members, expenses, settlements);
  let totalCreditsMinor = 0;
  let totalDebitsMinor = 0;
  let netSumMinor = 0;

  for (const b of balances) {
    const minor = toMinorUnits(b.netBalance);
    netSumMinor += minor;
    if (minor > 0) {
      totalCreditsMinor += minor;
    } else if (minor < 0) {
      totalDebitsMinor += Math.abs(minor);
    }
  }

  const suggestedTransactions = calculateMinimumTransactions(balances);
  const suggestedTotalMinor = suggestedTransactions.reduce(
    (sum, tx) => sum + toMinorUnits(tx.amount),
    0
  );

  const simulatedSettlements: Settlement[] = [
    ...settlements,
    ...suggestedTransactions.map((tx, idx) => ({
      id: `sim_reconcile_${idx}`,
      groupId: expenses[0]?.groupId ?? 'sim_group',
      fromMemberId: tx.fromMemberId,
      fromMemberName: tx.fromMemberName,
      toMemberId: tx.toMemberId,
      toMemberName: tx.toMemberName,
      amount: tx.amount,
      settledAt: '2026-01-01',
      confirmedBy: 'reconciler',
      status: 'completed' as const,
    })),
  ];

  const afterBalances = computeGroupBalances(members, expenses, simulatedSettlements);
  const reconciledZeroAfterSettlement = afterBalances.every(
    (b) => toMinorUnits(b.netBalance) === 0
  );

  const isBalanced =
    expenseSplitsMatch &&
    totalExpensesMinor === totalSplitsMinor &&
    totalCreditsMinor === totalDebitsMinor &&
    netSumMinor === 0 &&
    suggestedTotalMinor === totalCreditsMinor &&
    reconciledZeroAfterSettlement;

  return {
    totalExpensesMinor,
    totalSplitsMinor,
    expenseSplitsMatch,
    totalCreditsMinor,
    totalDebitsMinor,
    netSumMinor,
    suggestedTotalMinor,
    reconciledZeroAfterSettlement,
    isBalanced,
    balances,
    suggestedTransactions,
  };
}

export function getBudgetHealthStatus(spent: number, limit: number): BudgetHealthStatus {
  if (limit <= 0) return 'healthy';
  const ratio = spent / limit;
  if (ratio > 1) return 'exceeded';
  if (ratio >= 0.8) return 'warning';
  return 'healthy';
}

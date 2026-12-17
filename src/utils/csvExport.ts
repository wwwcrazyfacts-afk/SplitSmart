import type { CurrencyCode, Expense, Group, Settlement } from '../types/splitsmart';

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename: string, rows: string[][]): void {
  const csvContent =
    '\uFEFF' + rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportExpensesCsv(
  expenses: Expense[],
  groupsById: Record<string, Group>,
  fallbackCurrency: CurrencyCode
): void {
  const header = [
    'Date',
    'Group',
    'Group Currency',
    'Description',
    'Category',
    'Paid By',
    'Split Type',
    'Amount (Group Currency)',
    'Original Currency',
    'Original Amount',
    'Exchange Rate',
    'Participants',
    'Receipt',
  ];
  const rows = expenses.map((exp) => {
    const groupCurrency = groupsById[exp.groupId]?.currency ?? fallbackCurrency;
    const origCurrency = exp.currency ?? groupCurrency;
    const origAmount = exp.originalAmount ?? exp.amount;
    const rate = exp.exchangeRate ?? 1;
    return [
      exp.date,
      groupsById[exp.groupId]?.name ?? exp.groupId,
      groupCurrency,
      exp.description,
      exp.category,
      exp.paidByName,
      exp.splitType,
      exp.amount.toFixed(2),
      origCurrency,
      origAmount.toFixed(2),
      String(rate),
      exp.splits.map((s) => `${s.memberName}: ${s.amount.toFixed(2)} ${groupCurrency}`).join(' | '),
      exp.receiptName ?? '',
    ];
  });
  triggerCsvDownload(`splitsmart-expenses-${new Date().toISOString().slice(0, 10)}.csv`, [
    header,
    ...rows,
  ]);
}

export function exportGroupSummaryCsv(
  groups: Group[],
  expenses: Expense[],
  fallbackCurrency: CurrencyCode
): void {
  const header = [
    'Group Name',
    'Currency',
    'Members',
    'Budget Limit',
    'Total Spent',
    'Remaining',
    'Utilization (%)',
    'Expense Count',
  ];
  const rows = groups.map((group) => {
    const grpCurrency = group.currency ?? fallbackCurrency;
    const groupExpenses = expenses.filter((e) => e.groupId === group.id);
    const spent = groupExpenses.reduce((sum, e) => sum + e.amount, 0);
    const remaining = group.budgetLimit - spent;
    const utilization = group.budgetLimit > 0 ? (spent / group.budgetLimit) * 100 : 0;
    return [
      group.name,
      grpCurrency,
      String(group.members.length),
      group.budgetLimit.toFixed(2),
      spent.toFixed(2),
      remaining.toFixed(2),
      utilization.toFixed(1),
      String(groupExpenses.length),
    ];
  });
  triggerCsvDownload(`splitsmart-group-summary-${new Date().toISOString().slice(0, 10)}.csv`, [
    header,
    ...rows,
  ]);
}

export function exportSettlementsCsv(
  settlements: Settlement[],
  groupsById: Record<string, Group>,
  fallbackCurrency: CurrencyCode
): void {
  const header = ['Settled Date', 'Group', 'Currency', 'From', 'To', 'Amount', 'Status', 'Note'];
  const rows = settlements.map((s) => {
    const stlCurrency = s.currency ?? groupsById[s.groupId]?.currency ?? fallbackCurrency;
    return [
      s.settledAt,
      groupsById[s.groupId]?.name ?? s.groupId,
      stlCurrency,
      s.fromMemberName,
      s.toMemberName,
      s.amount.toFixed(2),
      s.status,
      s.note ?? '',
    ];
  });
  triggerCsvDownload(`splitsmart-settlements-${new Date().toISOString().slice(0, 10)}.csv`, [
    header,
    ...rows,
  ]);
}

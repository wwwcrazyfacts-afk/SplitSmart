import { useMemo, useState } from 'react';
import { useSplitSmart } from '../context/SplitSmartContext';
import { EXPENSE_CATEGORIES, type CurrencyCode, type Expense } from '../types/splitsmart';
import { formatCurrency, sumAmounts } from '../utils/currency';
import { exportExpensesCsv } from '../utils/csvExport';
import { formatUserError } from '../utils/errorMessages';
import { ConfirmDialog } from './ConfirmDialog';
import {
  IconAlert,
  IconClose,
  IconDownload,
  IconEdit,
  IconEye,
  IconPaperclip,
  IconPlus,
  IconReceipt,
  IconRotateCcw,
  IconSearch,
  IconTrash,
} from './Icons';
import { TableSkeleton } from './SkeletonLoaders';

interface ExpensesViewProps {
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
}

type SortOption = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export function ExpensesView({ onAddExpense, onEditExpense }: ExpensesViewProps) {
  const {
    profile,
    groups,
    expenses,
    loadingData,
    receiptPreviews,
    convertCurrency,
    removeExpense,
  } = useSplitSmart();
  const homeCurrency = profile?.currency ?? 'INR';

  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [payerFilter, setPayerFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');

  const [detailExpense, setDetailExpense] = useState<Expense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [actionError, setActionError] = useState('');

  const groupsById = useMemo(() => {
    const map: Record<string, (typeof groups)[number]> = {};
    for (const g of groups) map[g.id] = g;
    return map;
  }, [groups]);

  const uniquePayers = useMemo(() => {
    const names = new Set<string>();
    for (const e of expenses) names.add(e.paidByName);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [expenses]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    groupFilter !== 'all' ||
    categoryFilter !== 'all' ||
    payerFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    sortBy !== 'date_desc';

  const clearFilters = () => {
    setSearchQuery('');
    setGroupFilter('all');
    setCategoryFilter('all');
    setPayerFilter('all');
    setDateFrom('');
    setDateTo('');
    setSortBy('date_desc');
  };

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = expenses.filter((e) => {
      if (groupFilter !== 'all' && e.groupId !== groupFilter) return false;
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (payerFilter !== 'all' && e.paidByName !== payerFilter) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (q) {
        const groupName = groupsById[e.groupId]?.name.toLowerCase() ?? '';
        const match =
          e.description.toLowerCase().includes(q) ||
          e.paidByName.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.currency?.toLowerCase().includes(q) ?? false) ||
          groupName.includes(q);
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return a.date.localeCompare(b.date);
      if (sortBy === 'amount_desc') {
        const aHome = convertCurrency(a.amount, groupsById[a.groupId]?.currency ?? homeCurrency, homeCurrency);
        const bHome = convertCurrency(b.amount, groupsById[b.groupId]?.currency ?? homeCurrency, homeCurrency);
        return bHome - aHome;
      }
      if (sortBy === 'amount_asc') {
        const aHome = convertCurrency(a.amount, groupsById[a.groupId]?.currency ?? homeCurrency, homeCurrency);
        const bHome = convertCurrency(b.amount, groupsById[b.groupId]?.currency ?? homeCurrency, homeCurrency);
        return aHome - bHome;
      }
      return b.date.localeCompare(a.date);
    });
  }, [
    expenses,
    groupFilter,
    categoryFilter,
    payerFilter,
    dateFrom,
    dateTo,
    searchQuery,
    sortBy,
    groupsById,
    convertCurrency,
    homeCurrency,
  ]);

  const filteredTotalSummary = useMemo(() => {
    const distinctCurrencies = new Set<CurrencyCode>();
    for (const exp of filteredExpenses) {
      distinctCurrencies.add(groupsById[exp.groupId]?.currency ?? homeCurrency);
    }
    if (groupFilter !== 'all' && groupsById[groupFilter]) {
      const grpCur = groupsById[groupFilter].currency ?? homeCurrency;
      return {
        amount: sumAmounts(filteredExpenses.map((e) => e.amount)),
        currency: grpCur,
        converted: false,
      };
    }
    if (distinctCurrencies.size === 1) {
      const onlyCurrency = Array.from(distinctCurrencies)[0];
      return {
        amount: sumAmounts(filteredExpenses.map((e) => e.amount)),
        currency: onlyCurrency,
        converted: false,
      };
    }
    return {
      amount: sumAmounts(
        filteredExpenses.map((e) =>
          convertCurrency(e.amount, groupsById[e.groupId]?.currency ?? homeCurrency, homeCurrency)
        )
      ),
      currency: homeCurrency,
      converted: distinctCurrencies.size > 1,
    };
  }, [filteredExpenses, groupFilter, groupsById, homeCurrency, convertCurrency]);

  if (loadingData) {
    return <TableSkeleton rows={6} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#18352D]">
            Expenses & Transaction Ledger
          </h2>
          <p className="text-xs text-[#68756E]">
            Search, filter by group, category, payer, or date range, inspect FX conversions, and
            export CSV.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={filteredExpenses.length === 0}
            onClick={() => exportExpensesCsv(filteredExpenses, groupsById, homeCurrency)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#202B26] bg-[#FFFFFF] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <IconDownload className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={groups.length === 0}
            onClick={onAddExpense}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <IconPlus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-3 bg-[#FFFFFF] border border-[#C99B9B] rounded-lg text-xs text-[#991B1B] flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <IconAlert className="w-4 h-4 shrink-0" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError('')}
            aria-label="Dismiss error"
            className="p-1 hover:text-[#202B26]"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Multi-Faceted Filter Bar */}
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <IconSearch className="w-4 h-4 text-[#68756E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search description, payer, currency..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
            />
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Filter by group"
            className="px-3 py-2 text-xs bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
          >
            <option value="all">All Groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.currency ?? homeCurrency})
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 text-xs bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
          >
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={payerFilter}
            onChange={(e) => setPayerFilter(e.target.value)}
            aria-label="Filter by payer"
            className="px-3 py-2 text-xs bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
          >
            <option value="all">All Payers</option>
            {uniquePayers.map((payer) => (
              <option key={payer} value={payer}>
                Paid by {payer}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EBE7]">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#68756E]">Date range:</span>
            <input
              type="date"
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#F7F9F7] border border-[#E5EBE7] rounded-md focus:outline-none focus:border-[#137C58]"
            />
            <span className="text-[#68756E]">to</span>
            <input
              type="date"
              aria-label="To date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#F7F9F7] border border-[#E5EBE7] rounded-md focus:outline-none focus:border-[#137C58]"
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort expenses"
              className="px-2.5 py-1.5 text-xs bg-[#F7F9F7] border border-[#E5EBE7] rounded-md focus:outline-none focus:border-[#137C58]"
            >
              <option value="date_desc">Sort: Newest First</option>
              <option value="date_asc">Sort: Oldest First</option>
              <option value="amount_desc">Sort: Highest Amount</option>
              <option value="amount_asc">Sort: Lowest Amount</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#137C58] hover:underline whitespace-nowrap"
              >
                <IconRotateCcw className="w-3 h-3" />
                Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#68756E]">
        <span>
          Showing{' '}
          <strong className="text-[#18352D] font-mono tabular-nums">
            {filteredExpenses.length}
          </strong>{' '}
          of {expenses.length} transactions
        </span>
        <span>
          Filtered total{filteredTotalSummary.converted ? ` (converted to ${filteredTotalSummary.currency})` : ''}:{' '}
          <strong className="text-[#18352D] font-mono tabular-nums">
            {filteredExpenses.length > 0
              ? formatCurrency(filteredTotalSummary.amount, filteredTotalSummary.currency)
              : '—'}
          </strong>
        </span>
      </div>

      {/* Table */}
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl overflow-hidden">
        {filteredExpenses.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Group</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Paid By</th>
                  <th className="py-3 px-4">Split</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {filteredExpenses.map((exp) => {
                  const grpCurrency = groupsById[exp.groupId]?.currency ?? homeCurrency;
                  const hasFxOrigin =
                    exp.currency &&
                    typeof exp.originalAmount === 'number' &&
                    exp.currency !== grpCurrency;
                  return (
                    <tr key={exp.id} className="hover:bg-[#F7F9F7] transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#68756E] whitespace-nowrap">
                        {exp.date}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#202B26] flex items-center gap-1.5">
                          <span>{exp.description}</span>
                          {exp.receiptName && (
                            <span
                              title={`Receipt: ${exp.receiptName}`}
                              aria-label={`Receipt: ${exp.receiptName}`}
                              className="inline-flex text-[#137C58] shrink-0"
                            >
                              <IconPaperclip className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#68756E]">
                          Shared among {exp.splits.length}{' '}
                          {exp.splits.length === 1 ? 'member' : 'members'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#68756E] whitespace-nowrap">
                        {groupsById[exp.groupId]?.name ?? 'Group'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#68756E] whitespace-nowrap">
                        {exp.category}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#202B26] whitespace-nowrap">
                        {exp.paidByName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#68756E] capitalize whitespace-nowrap">
                        {exp.splitType}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-[#18352D]">
                          {formatCurrency(exp.amount, grpCurrency)}
                        </div>
                        {hasFxOrigin && exp.currency && exp.originalAmount && (
                          <div className="text-[11px] text-[#68756E]">
                            {formatCurrency(exp.originalAmount, exp.currency)} · 1 {exp.currency} ={' '}
                            {exp.exchangeRate ?? 1} {grpCurrency}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailExpense(exp)}
                            aria-label={`Inspect ${exp.description}`}
                            className="p-2 text-[#68756E] hover:text-[#202B26] rounded-md"
                          >
                            <IconEye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditExpense(exp)}
                            aria-label={`Edit ${exp.description}`}
                            className="p-2 text-[#68756E] hover:text-[#137C58] rounded-md"
                          >
                            <IconEdit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingExpense(exp)}
                            aria-label={`Delete ${exp.description}`}
                            className="p-2 text-[#68756E] hover:text-[#991B1B] rounded-md"
                          >
                            <IconTrash className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : expenses.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#F0F4F1] text-[#137C58] flex items-center justify-center mx-auto">
              <IconReceipt className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-[#18352D]">No expenses recorded yet</p>
            <p className="text-xs text-[#68756E] max-w-sm mx-auto">
              {groups.length > 0
                ? 'Log your first shared dinner, rent bill, or international trip expense to divide it among group members.'
                : 'Create a group first, then record shared bills here.'}
            </p>
            {groups.length > 0 && (
              <button
                type="button"
                onClick={onAddExpense}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg transition-colors"
              >
                <IconPlus className="w-4 h-4" />
                Add your first expense
              </button>
            )}
          </div>
        ) : (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-[#18352D]">No matching expenses found</p>
            <p className="text-xs text-[#68756E]">
              Try adjusting your search or filter criteria, or clear active filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg transition-colors"
            >
              <IconRotateCcw className="w-3.5 h-3.5" />
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* Expense Detail / Receipt Drawer Modal */}
      {detailExpense &&
        (() => {
          const detailGroupCurrency = groupsById[detailExpense.groupId]?.currency ?? homeCurrency;
          const hasFxOrigin =
            detailExpense.currency &&
            typeof detailExpense.originalAmount === 'number' &&
            detailExpense.currency !== detailGroupCurrency;
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#18352D]/50 p-4"
              role="dialog"
              aria-modal="true"
            >
              <div className="w-full max-w-lg bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E5EBE7]">
                  <div>
                    <h3 className="text-lg font-bold text-[#18352D]">
                      {detailExpense.description}
                    </h3>
                    <p className="text-xs text-[#68756E] mt-0.5">
                      {groupsById[detailExpense.groupId]?.name ?? 'Group'} · {detailExpense.category} ·{' '}
                      {detailExpense.date}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailExpense(null)}
                    aria-label="Close detail"
                    className="p-1 text-[#68756E] hover:text-[#202B26] rounded-md"
                  >
                    <IconClose className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between p-4 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg">
                  <div>
                    <div className="text-xs text-[#68756E]">Paid by {detailExpense.paidByName}</div>
                    <div className="text-xs text-[#68756E] capitalize mt-0.5">
                      Method: {detailExpense.splitType} split
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold font-mono tabular-nums text-[#18352D]">
                      {formatCurrency(detailExpense.amount, detailGroupCurrency)}
                    </div>
                    {hasFxOrigin && detailExpense.currency && detailExpense.originalAmount && (
                      <div className="text-xs font-mono text-[#68756E] mt-0.5">
                        Original: {formatCurrency(detailExpense.originalAmount, detailExpense.currency)} · 1{' '}
                        {detailExpense.currency} = {detailExpense.exchangeRate ?? 1}{' '}
                        {detailGroupCurrency}
                      </div>
                    )}
                  </div>
                </div>

                <div className="border border-[#E5EBE7] rounded-lg divide-y divide-[#E5EBE7]">
                  {detailExpense.splits.map((s) => (
                    <div
                      key={s.memberId}
                      className="px-4 py-2.5 flex items-center justify-between text-sm"
                    >
                      <span className="text-[#202B26] font-medium">
                        {s.memberName}
                        {s.percentage !== undefined ? ` (${s.percentage}%)` : ''}
                      </span>
                      <span className="font-mono tabular-nums text-[#18352D]">
                        {formatCurrency(s.amount, detailGroupCurrency)}
                      </span>
                    </div>
                  ))}
                </div>

                {detailExpense.notes && (
                  <div className="text-xs text-[#68756E]">
                    <span className="font-medium text-[#202B26]">Notes:</span> {detailExpense.notes}
                  </div>
                )}

                {detailExpense.receiptName && (
                  <div className="p-3 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#202B26]">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <IconPaperclip className="w-3.5 h-3.5 text-[#137C58]" />
                        {detailExpense.receiptName}
                      </span>
                      {detailExpense.receiptSize && (
                        <span className="font-mono text-[#68756E]">
                          {(detailExpense.receiptSize / 1024).toFixed(0)} KB
                        </span>
                      )}
                    </div>
                    {receiptPreviews[detailExpense.id] && (
                      <img
                        src={receiptPreviews[detailExpense.id]}
                        alt={`Uploaded receipt ${detailExpense.receiptName}`}
                        className="max-h-48 w-full object-contain rounded border border-[#E5EBE7] bg-[#FFFFFF]"
                      />
                    )}
                  </div>
                )}

                <div className="flex justify-between pt-2 border-t border-[#E5EBE7]">
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailExpense;
                      setDetailExpense(null);
                      onEditExpense(target);
                    }}
                    className="px-4 py-2 text-xs font-medium text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg"
                  >
                    Edit Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailExpense(null)}
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Delete Expense Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingExpense)}
        title="Delete this expense?"
        description={`Remove "${deletingExpense?.description}" (${formatCurrency(
          deletingExpense?.amount ?? 0,
          deletingExpense ? (groupsById[deletingExpense.groupId]?.currency ?? homeCurrency) : homeCurrency
        )})? Member balances and group budgets will recalculate immediately.`}
        confirmLabel="Delete Expense"
        variant="danger"
        loading={busyDelete}
        onCancel={() => setDeletingExpense(null)}
        onConfirm={async () => {
          if (!deletingExpense) return;
          setBusyDelete(true);
          setActionError('');
          try {
            await removeExpense(deletingExpense.groupId, deletingExpense.id);
            setDeletingExpense(null);
          } catch (err) {
            setActionError(formatUserError(err, 'Unable to delete expense.'));
            setDeletingExpense(null);
          } finally {
            setBusyDelete(false);
          }
        }}
      />
    </div>
  );
}

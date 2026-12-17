import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { IconCalendar, IconDownload, IconReports, IconRotateCcw } from './Icons';
import { DashboardSkeleton } from './SkeletonLoaders';
import { useSplitSmart } from '../context/SplitSmartContext';
import { EXPENSE_CATEGORIES } from '../types/splitsmart';
import { formatCurrency, fromMinorUnits, sumAmounts, toMinorUnits } from '../utils/currency';
import { computeGroupBalances } from '../utils/splitEngine';
import {
  exportExpensesCsv,
  exportGroupSummaryCsv,
  exportSettlementsCsv,
} from '../utils/csvExport';

export function ReportsView() {
  const { loadingData, profile, groups, expenses, settlements, convertCurrency } = useSplitSmart();
  const homeCurrency = profile?.currency ?? 'INR';
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const hasFilters = selectedGroupId !== 'all' || Boolean(dateFrom) || Boolean(dateTo);

  const resetFilters = () => {
    setSelectedGroupId('all');
    setDateFrom('');
    setDateTo('');
  };

  const groupsById = useMemo(() => {
    const map: Record<string, (typeof groups)[number]> = {};
    for (const g of groups) map[g.id] = g;
    return map;
  }, [groups]);

  const currency =
    selectedGroupId !== 'all' && groupsById[selectedGroupId]
      ? (groupsById[selectedGroupId].currency ?? homeCurrency)
      : homeCurrency;

  const scopedExpenses = useMemo(
    () =>
      expenses.filter((e) => {
        if (selectedGroupId !== 'all' && e.groupId !== selectedGroupId) return false;
        if (dateFrom && e.date < dateFrom) return false;
        if (dateTo && e.date > dateTo) return false;
        return true;
      }),
    [expenses, selectedGroupId, dateFrom, dateTo]
  );

  const scopedSettlements = useMemo(
    () =>
      settlements.filter((s) => {
        if (selectedGroupId !== 'all' && s.groupId !== selectedGroupId) return false;
        if (dateFrom && s.settledAt < dateFrom) return false;
        if (dateTo && s.settledAt > dateTo) return false;
        return true;
      }),
    [settlements, selectedGroupId, dateFrom, dateTo]
  );

  const scopedGroups = useMemo(
    () => (selectedGroupId === 'all' ? groups : groups.filter((g) => g.id === selectedGroupId)),
    [groups, selectedGroupId]
  );

  const monthlyReport = useMemo(() => {
    const map = new Map<string, { month: string; spent: number; count: number }>();
    for (const exp of scopedExpenses) {
      const mKey = exp.date.slice(0, 7);
      const grpCur = groupsById[exp.groupId]?.currency ?? homeCurrency;
      const converted = convertCurrency(exp.amount, grpCur, currency);
      const existing = map.get(mKey) ?? { month: mKey, spent: 0, count: 0 };
      existing.spent = sumAmounts([existing.spent, converted]);
      existing.count += 1;
      map.set(mKey, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((item) => ({
        ...item,
        spent: Number(item.spent.toFixed(2)),
      }));
  }, [scopedExpenses, groupsById, homeCurrency, currency, convertCurrency]);

  const groupUtilizationChart = useMemo(() => {
    return scopedGroups.map((g) => {
      const grpCur = g.currency ?? homeCurrency;
      const rawSpent = sumAmounts(
        scopedExpenses.filter((e) => e.groupId === g.id).map((e) => e.amount)
      );
      return {
        name: g.name,
        Budget: convertCurrency(g.budgetLimit, grpCur, currency),
        Spent: convertCurrency(rawSpent, grpCur, currency),
      };
    });
  }, [scopedGroups, scopedExpenses, homeCurrency, currency, convertCurrency]);

  const categoryAnalytics = useMemo(() => {
    const convertedAll = scopedExpenses.map((e) => ({
      category: e.category,
      convertedAmount: convertCurrency(
        e.amount,
        groupsById[e.groupId]?.currency ?? homeCurrency,
        currency
      ),
    }));
    const total = sumAmounts(convertedAll.map((item) => item.convertedAmount));
    return EXPENSE_CATEGORIES.map((cat) => {
      const catExpenses = convertedAll.filter((e) => e.category === cat);
      const amount = sumAmounts(catExpenses.map((e) => e.convertedAmount));
      return {
        category: cat,
        count: catExpenses.length,
        amount,
        sharePct: total > 0 ? (amount / total) * 100 : 0,
      };
    }).sort((a, b) => b.amount - a.amount);
  }, [scopedExpenses, groupsById, homeCurrency, currency, convertCurrency]);

  const individualContributions = useMemo(() => {
    const agg = new Map<
      string,
      {
        name: string;
        paidMinor: number;
        shareMinor: number;
        settledOutMinor: number;
        settledInMinor: number;
        netMinor: number;
      }
    >();

    for (const grp of scopedGroups) {
      const grpCur = grp.currency ?? homeCurrency;
      const grpExp = scopedExpenses.filter((e) => e.groupId === grp.id);
      const grpStl = scopedSettlements.filter((s) => s.groupId === grp.id);
      const balances = computeGroupBalances(grp.members, grpExp, grpStl);

      for (const b of balances) {
        const key = selectedGroupId === 'all' ? b.memberName.trim().toLowerCase() : b.memberId;
        const cur = agg.get(key) ?? {
          name: b.memberName,
          paidMinor: 0,
          shareMinor: 0,
          settledOutMinor: 0,
          settledInMinor: 0,
          netMinor: 0,
        };
        cur.paidMinor += toMinorUnits(convertCurrency(b.totalPaid, grpCur, currency));
        cur.shareMinor += toMinorUnits(convertCurrency(b.totalShare, grpCur, currency));
        cur.settledOutMinor += toMinorUnits(convertCurrency(b.settledOut, grpCur, currency));
        cur.settledInMinor += toMinorUnits(convertCurrency(b.settledIn, grpCur, currency));
        cur.netMinor += toMinorUnits(convertCurrency(b.netBalance, grpCur, currency));
        agg.set(key, cur);
      }
    }

    return Array.from(agg.values())
      .map((entry) => ({
        name: entry.name,
        paid: fromMinorUnits(entry.paidMinor),
        share: fromMinorUnits(entry.shareMinor),
        settledOut: fromMinorUnits(entry.settledOutMinor),
        settledIn: fromMinorUnits(entry.settledInMinor),
        net: fromMinorUnits(entry.netMinor),
      }))
      .sort((a, b) => b.paid - a.paid);
  }, [
    scopedGroups,
    scopedExpenses,
    scopedSettlements,
    selectedGroupId,
    homeCurrency,
    currency,
    convertCurrency,
  ]);

  const contributionTotals = useMemo(
    () => ({
      paid: sumAmounts(individualContributions.map((r) => r.paid)),
      share: sumAmounts(individualContributions.map((r) => r.share)),
      net: sumAmounts(individualContributions.map((r) => r.net)),
    }),
    [individualContributions]
  );

  if (loadingData) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#18352D]">
            Reports & Financial Analytics
          </h2>
          <p className="text-xs text-[#68756E]">
            Monthly spending trends, budget utilization charts, individual contributions, and CSV
            exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={scopedExpenses.length === 0}
            onClick={() => exportExpensesCsv(scopedExpenses, groupsById, currency)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18352D] bg-[#FFFFFF] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <IconDownload className="w-3.5 h-3.5 text-[#137C58]" />
            Expenses CSV
          </button>

          <button
            type="button"
            disabled={scopedGroups.length === 0}
            onClick={() => exportGroupSummaryCsv(scopedGroups, scopedExpenses, currency)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18352D] bg-[#FFFFFF] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <IconDownload className="w-3.5 h-3.5 text-[#137C58]" />
            Group Summary CSV
          </button>

          <button
            type="button"
            disabled={scopedSettlements.length === 0}
            onClick={() => exportSettlementsCsv(scopedSettlements, groupsById, currency)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18352D] bg-[#FFFFFF] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <IconDownload className="w-3.5 h-3.5 text-[#137C58]" />
            Settlements CSV
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="report-group-filter" className="text-xs font-medium text-[#68756E]">
            Group
          </label>
          <select
            id="report-group-filter"
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            className="px-3 py-1.5 text-xs text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
          >
            <option value="all">All Groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.currency ?? homeCurrency})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <IconCalendar className="w-3.5 h-3.5 text-[#68756E]" />
          <label htmlFor="report-date-from" className="text-xs font-medium text-[#68756E]">
            From
          </label>
          <input
            id="report-date-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="report-date-to" className="text-xs font-medium text-[#68756E]">
            To
          </label>
          <input
            id="report-date-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18352D] bg-[#F0F4F1] border border-[#E5EBE7] hover:bg-[#E5EBE7] rounded-lg ml-auto"
          >
            <IconRotateCcw className="w-3 h-3" />
            Reset Filters
          </button>
        )}
      </div>

      {/* Spending Trend & Budget Utilization Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <h3 className="text-base font-semibold text-[#18352D] mb-1">
            Monthly Spending Trend
          </h3>
          <p className="text-xs text-[#68756E] mb-4">
            Recorded expenditure across months for the selected filter scope
          </p>
          <div className="h-64">
            {monthlyReport.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyReport} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: '#68756E', fontSize: 11 }}
                    axisLine={{ stroke: '#E5EBE7' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#68756E', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(Number(v), currency, { compact: true })}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value), currency)}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5EBE7',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="spent" name="Spent" fill="#137C58" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
                <IconReports className="w-6 h-6 text-[#68756E] mb-2" />
                <p className="text-sm font-medium text-[#202B26]">No analytics data yet</p>
                <p className="text-xs text-[#68756E] mt-1">
                  {hasFilters
                    ? 'No expenses match your selected group or date range.'
                    : 'Record shared expenses to chart monthly spending trends.'}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <h3 className="text-base font-semibold text-[#18352D] mb-1">
            Group Budget Utilization Chart
          </h3>
          <p className="text-xs text-[#68756E] mb-4">Allocated group budget vs actual spend</p>
          <div className="h-64">
            {groupUtilizationChart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={groupUtilizationChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#68756E', fontSize: 11 }}
                    axisLine={{ stroke: '#E5EBE7' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#68756E', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(Number(v), currency, { compact: true })}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value), currency)}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5EBE7',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Budget" fill="#C7DBD3" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="Spent" fill="#137C58" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
                <p className="text-sm font-medium text-[#202B26]">No group budget data yet</p>
                <p className="text-xs text-[#68756E] mt-1">
                  Create a group with a budget limit to track utilization.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Category Analytics & Monthly Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <h3 className="text-base font-semibold text-[#18352D] mb-1">Category-Wise Analytics</h3>
          <p className="text-xs text-[#68756E] mb-4">Spend share across expense categories</p>
          {scopedExpenses.length > 0 ? (
            <div className="overflow-x-auto border border-[#E5EBE7] rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4 text-right">Count</th>
                    <th className="py-2.5 px-4 text-right">Share</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EBE7] text-sm">
                  {categoryAnalytics.map((c) => (
                    <tr key={c.category} className="hover:bg-[#F7F9F7]">
                      <td className="py-2.5 px-4 font-medium text-[#18352D] text-xs">{c.category}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#68756E]">
                        {c.count}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#68756E]">
                        {c.sharePct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-[#18352D]">
                        {formatCurrency(c.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-10 text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
              <p className="text-sm font-medium text-[#202B26]">No category analytics yet</p>
              <p className="text-xs text-[#68756E] mt-1">
                Category shares will calculate automatically once expenses are logged.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <h3 className="text-base font-semibold text-[#18352D] mb-1">
            Individual Contribution Report
          </h3>
          <p className="text-xs text-[#68756E] mb-4">
            Total paid out-of-pocket vs fair share and net settlement balance
          </p>
          {individualContributions.length > 0 && scopedExpenses.length > 0 ? (
            <div className="overflow-x-auto border border-[#E5EBE7] rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                    <th className="py-2.5 px-4">Member</th>
                    <th className="py-2.5 px-4 text-right">Total Paid</th>
                    <th className="py-2.5 px-4 text-right">Fair Share</th>
                    <th className="py-2.5 px-4 text-right">Net Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EBE7] text-sm">
                  {individualContributions.map((row) => (
                    <tr key={row.name} className="hover:bg-[#F7F9F7]">
                      <td className="py-2.5 px-4 font-medium text-[#18352D] text-xs">{row.name}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#202B26]">
                        {formatCurrency(row.paid, currency)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#68756E]">
                        {formatCurrency(row.share, currency)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold ${
                          row.net > 0.01
                            ? 'text-[#137C58]'
                            : row.net < -0.01
                              ? 'text-[#991B1B]'
                              : 'text-[#68756E]'
                        }`}
                      >
                        {formatCurrency(row.net, currency, { showSign: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#F0F4F1] border-t border-[#E5EBE7] text-xs font-semibold text-[#18352D]">
                    <td className="py-2.5 px-4">Total Reconciliation</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {formatCurrency(contributionTotals.paid, currency)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {formatCurrency(contributionTotals.share, currency)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#137C58]">
                      {formatCurrency(contributionTotals.net, currency, { showSign: true })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="py-10 text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
              <p className="text-sm font-medium text-[#202B26]">No member contributions yet</p>
              <p className="text-xs text-[#68756E] mt-1">
                Contribution totals and reconciliation appear after recording shared bills.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Monthly Summary & Group-Wise Spending */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <h3 className="text-base font-semibold text-[#18352D] mb-1">Monthly Expense Summary</h3>
          <p className="text-xs text-[#68756E] mb-4">Month-over-month ledger totals</p>
          {monthlyReport.length > 0 ? (
            <div className="overflow-x-auto border border-[#E5EBE7] rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                    <th className="py-2.5 px-4">Month</th>
                    <th className="py-2.5 px-4 text-right">Transactions</th>
                    <th className="py-2.5 px-4 text-right">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EBE7] text-sm">
                  {monthlyReport.map((row) => (
                    <tr key={row.month} className="hover:bg-[#F7F9F7]">
                      <td className="py-2.5 px-4 font-mono text-xs text-[#18352D]">{row.month}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#68756E]">
                        {row.count}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#18352D]">
                        {formatCurrency(row.spent, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
              <p className="text-sm font-medium text-[#202B26]">No monthly records yet</p>
              <p className="text-xs text-[#68756E] mt-1">
                Monthly breakdowns populate as bills are logged.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#18352D]">Group-Wise Spending Report</h3>
            <p className="text-xs text-[#68756E]">
              Budget allocation, actual expenditure, remaining allowance, and utilization rate per
              group
            </p>
          </div>
          {scopedGroups.length > 0 ? (
            <div className="overflow-x-auto border border-[#E5EBE7] rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                    <th className="py-2.5 px-4">Group</th>
                    <th className="py-2.5 px-4 text-right">Members</th>
                    <th className="py-2.5 px-4 text-right">Expenses</th>
                    <th className="py-2.5 px-4 text-right">Budget</th>
                    <th className="py-2.5 px-4 text-right">Spent</th>
                    <th className="py-2.5 px-4 text-right">Remaining</th>
                    <th className="py-2.5 px-4 text-right">Utilization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EBE7] text-sm">
                  {scopedGroups.map((grp) => {
                    const grpCurrency = grp.currency ?? homeCurrency;
                    const grpExp = scopedExpenses.filter((e) => e.groupId === grp.id);
                    const spent = sumAmounts(grpExp.map((e) => e.amount));
                    const remaining = grp.budgetLimit - spent;
                    const utilPct = grp.budgetLimit > 0 ? (spent / grp.budgetLimit) * 100 : 0;
                    return (
                      <tr key={grp.id} className="hover:bg-[#F7F9F7]">
                        <td className="py-2.5 px-4 font-medium text-[#18352D] text-xs">
                          {grp.name}{' '}
                          <span className="font-mono font-normal text-[#68756E]">
                            ({grpCurrency})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#68756E]">
                          {grp.members.length}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#68756E]">
                          {grpExp.length}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#202B26]">
                          {formatCurrency(grp.budgetLimit, grpCurrency)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-[#18352D]">
                          {formatCurrency(spent, grpCurrency)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold ${
                            remaining < 0 ? 'text-[#991B1B]' : 'text-[#137C58]'
                          }`}
                        >
                          {formatCurrency(remaining, grpCurrency)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums text-xs font-medium ${
                            utilPct > 100
                              ? 'text-[#991B1B]'
                              : utilPct >= 80
                                ? 'text-[#7A5912]'
                                : 'text-[#137C58]'
                          }`}
                        >
                          {utilPct.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
              <p className="text-sm font-medium text-[#202B26]">No groups created yet</p>
              <p className="text-xs text-[#68756E] mt-1">
                Create your first group to compare budgets against actual spending.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

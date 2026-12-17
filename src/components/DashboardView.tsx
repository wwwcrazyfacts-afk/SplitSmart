import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSplitSmart } from '../context/SplitSmartContext';
import { formatCurrency, sumAmounts } from '../utils/currency';
import { getBudgetHealthStatus } from '../utils/splitEngine';
import { EXPENSE_CATEGORIES, type ActivityItem } from '../types/splitsmart';
import {
  IconAlert,
  IconPlus,
  IconReceipt,
  IconReports,
  IconUsers,
} from './Icons';
import { DashboardSkeleton } from './SkeletonLoaders';

export type NavTab =
  | 'dashboard'
  | 'groups'
  | 'expenses'
  | 'settlements'
  | 'budgets'
  | 'reports'
  | 'settings';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  onOpenAddExpense: () => void;
  onOpenCreateGroup: () => void;
}

const CHART_COLORS = [
  '#137C58',
  '#18352D',
  '#235C48',
  '#2E8A68',
  '#4A6159',
  '#68756E',
  '#8C9E97',
];

export function DashboardView({
  onNavigate,
  onOpenAddExpense,
  onOpenCreateGroup,
}: DashboardViewProps) {
  const { profile, groups, expenses, settlements, loadingData, convertCurrency } = useSplitSmart();

  const currency = profile?.currency ?? 'INR';

  const groupsById = useMemo(() => {
    const map: Record<string, (typeof groups)[number]> = {};
    for (const g of groups) map[g.id] = g;
    return map;
  }, [groups]);

  const stats = useMemo(() => {
    const totalBudget = sumAmounts(
      groups.map((g) => convertCurrency(g.budgetLimit || 0, g.currency ?? currency, currency))
    );
    const totalExpenses = sumAmounts(
      expenses.map((e) =>
        convertCurrency(e.amount, groupsById[e.groupId]?.currency ?? currency, currency)
      )
    );
    const remainingBudget = sumAmounts([totalBudget, -totalExpenses]);
    const status = getBudgetHealthStatus(totalExpenses, totalBudget);
    return {
      totalBudget,
      totalExpenses,
      remainingBudget,
      activeGroups: groups.length,
      status,
    };
  }, [groups, expenses, groupsById, currency, convertCurrency]);

  const budgetWarnings = useMemo(() => {
    if (profile?.notifications?.budgetAlert === false) return [];
    const alerts: { label: string; pct: number; exceeded: boolean }[] = [];
    for (const grp of groups) {
      if (grp.budgetLimit <= 0) continue;
      const spent = sumAmounts(
        expenses.filter((e) => e.groupId === grp.id).map((e) => e.amount)
      );
      const ratio = spent / grp.budgetLimit;
      if (ratio >= 0.8) {
        alerts.push({
          label: grp.name,
          pct: Math.round(ratio * 100),
          exceeded: ratio > 1,
        });
      }
    }
    return alerts;
  }, [groups, expenses, profile?.notifications?.budgetAlert]);

  const monthlyData = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const exp of expenses) {
      const monthKey = exp.date.slice(0, 7);
      const list = map.get(monthKey) ?? [];
      const grpCurrency = groupsById[exp.groupId]?.currency ?? currency;
      list.push(convertCurrency(exp.amount, grpCurrency, currency));
      map.set(monthKey, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, amounts]) => {
        const [y, m] = month.split('-');
        const label = new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-US', {
          month: 'short',
          year: '2-digit',
        });
        return { month: label, total: sumAmounts(amounts) };
      });
  }, [expenses, groupsById, currency, convertCurrency]);

  const categoryData = useMemo(() => {
    const totals = new Map<string, number[]>();
    for (const c of EXPENSE_CATEGORIES) totals.set(c, []);
    for (const exp of expenses) {
      const list = totals.get(exp.category) ?? [];
      const grpCurrency = groupsById[exp.groupId]?.currency ?? currency;
      list.push(convertCurrency(exp.amount, grpCurrency, currency));
      totals.set(exp.category, list);
    }
    return Array.from(totals.entries())
      .map(([name, amounts]) => ({ name, value: sumAmounts(amounts) }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [expenses, groupsById, currency, convertCurrency]);

  const recentActivity: ActivityItem[] = useMemo(() => {
    const expItems: ActivityItem[] = expenses.map((e) => ({
      id: `act_e_${e.id}`,
      type: 'expense',
      groupId: e.groupId,
      groupName: groupsById[e.groupId]?.name ?? 'Group',
      title: e.description,
      subtitle: `${e.paidByName} paid · ${e.category}`,
      amount: e.amount,
      currency: groupsById[e.groupId]?.currency ?? currency,
      date: e.date,
    }));
    const stlItems: ActivityItem[] = settlements.map((s) => ({
      id: `act_s_${s.id}`,
      type: 'settlement',
      groupId: s.groupId,
      groupName: groupsById[s.groupId]?.name ?? 'Group',
      title: `${s.fromMemberName} settled with ${s.toMemberName}`,
      subtitle: 'Recorded offline settlement',
      amount: s.amount,
      currency: s.currency ?? groupsById[s.groupId]?.currency ?? currency,
      date: s.settledAt,
    }));
    return [...expItems, ...stlItems]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [expenses, settlements, groupsById, currency]);

  if (loadingData) {
    return <DashboardSkeleton />;
  }

  if (groups.length === 0) {
    return (
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6 space-y-5">
        <div className="w-11 h-11 rounded-lg bg-[#F0F4F1] text-[#137C58] flex items-center justify-center mx-auto">
          <IconUsers className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-[#18352D]">
            Your shared expenses start here.
          </h2>
          <p className="text-sm text-[#68756E] max-w-md mx-auto leading-relaxed">
            Create a group with friends to start tracking shared expenses, monitoring budgets, and
            calculating clean settlement paths.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenCreateGroup}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg transition-colors duration-150"
          >
            <IconPlus className="w-4 h-4" />
            Create your first group
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Unified 4-Column Fintech Metric Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5EBE7]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#68756E]">Total Group Budget</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#18352D]">
            {formatCurrency(stats.totalBudget, currency)}
          </div>
          <div className="mt-1.5 text-xs text-[#68756E]">
            Combined limit across {stats.activeGroups}{' '}
            {stats.activeGroups === 1 ? 'group' : 'groups'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#68756E]">Total Expenses</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#18352D]">
            {expenses.length > 0 ? formatCurrency(stats.totalExpenses, currency) : '—'}
          </div>
          <div className="mt-1.5 text-xs text-[#68756E]">
            {expenses.length > 0
              ? `${expenses.length} recorded ${expenses.length === 1 ? 'transaction' : 'transactions'}`
              : 'No expenses logged yet'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#68756E]">Remaining Budget</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              stats.remainingBudget < 0 ? 'text-[#991B1B]' : 'text-[#137C58]'
            }`}
          >
            {formatCurrency(stats.remainingBudget, currency)}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs">
            {stats.status === 'exceeded' ? (
              <span className="inline-flex items-center gap-1 text-[#991B1B] font-medium">
                <IconAlert className="w-3.5 h-3.5" />
                Budget Exceeded
              </span>
            ) : stats.status === 'warning' ? (
              <span className="inline-flex items-center gap-1 text-[#B45309] font-medium">
                <IconAlert className="w-3.5 h-3.5" />
                Approaching Limit
              </span>
            ) : (
              <span className="text-[#137C58] font-medium">Within Budget</span>
            )}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#68756E]">Active Groups</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#18352D]">
            {stats.activeGroups}
          </div>
          <div className="mt-1.5 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('groups')}
              className="text-[#137C58] font-medium hover:underline"
            >
              Manage groups →
            </button>
          </div>
        </div>
      </div>

      {/* Budget Threshold Warning Strip */}
      {budgetWarnings.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#D9C79E] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#92400E]">
            <IconAlert className="w-4 h-4 shrink-0" />
            <span>
              Budget notice:{' '}
              {budgetWarnings
                .map((w) => `${w.label} (${w.pct}%${w.exceeded ? ' exceeded' : ' used'})`)
                .join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="font-semibold text-[#92400E] hover:underline whitespace-nowrap"
          >
            Review budgets →
          </button>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#18352D]">Monthly Spending Trend</h2>
              <p className="text-xs text-[#68756E]">Aggregated shared expenses by month</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#137C58] hover:underline whitespace-nowrap shrink-0"
            >
              View reports
            </button>
          </div>

          <div className="h-64 w-full">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: '#68756E', fontSize: 12 }}
                    axisLine={{ stroke: '#E5EBE7' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#68756E', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(Number(v), currency, { compact: true })}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value), currency), 'Spent']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5EBE7',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" fill="#137C58" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full border border-dashed border-[#E5EBE7] bg-[#F7F9F7] rounded-lg flex flex-col items-center justify-center p-6 text-center space-y-2">
                <IconReports className="w-6 h-6 text-[#68756E]" />
                <div className="text-sm font-medium text-[#202B26]">No spending trend yet</div>
                <p className="text-xs text-[#68756E] max-w-xs">
                  Monthly spending charts populate automatically once your first shared expense is
                  logged.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#18352D]">Category Breakdown</h2>
            <p className="text-xs text-[#68756E]">Distribution across student expense categories</p>
          </div>

          {categoryData.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value), currency)}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5EBE7',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5">
                {categoryData.slice(0, 6).map((item, idx) => {
                  const pct =
                    stats.totalExpenses > 0 ? (item.value / stats.totalExpenses) * 100 : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="text-[#202B26] truncate">{item.name}</span>
                      </div>
                      <span className="font-mono tabular-nums text-[#68756E] shrink-0">
                        {pct.toFixed(0)}% · {formatCurrency(item.value, currency)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="h-52 border border-dashed border-[#E5EBE7] bg-[#F7F9F7] rounded-lg flex flex-col items-center justify-center p-6 text-center space-y-2">
              <IconReceipt className="w-6 h-6 text-[#68756E]" />
              <div className="text-sm font-medium text-[#202B26]">No category data yet</div>
              <p className="text-xs text-[#68756E] max-w-xs">
                Category shares appear once expenses are recorded across your groups.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Recent Transactions + Group Overview & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#18352D]">Recent Transactions</h2>
              <p className="text-xs text-[#68756E]">Latest shared bills across your active groups</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenAddExpense}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <IconPlus className="w-3.5 h-3.5" />
                Add Expense
              </button>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="text-xs font-medium text-[#137C58] hover:underline whitespace-nowrap shrink-0"
              >
                See all
              </button>
            </div>
          </div>

          {expenses.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Description</th>
                    <th className="py-2.5 pr-4">Group</th>
                    <th className="py-2.5 pr-4">Paid By</th>
                    <th className="py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EBE7] text-sm">
                  {expenses.slice(0, 6).map((exp) => {
                    const grpCurrency = groupsById[exp.groupId]?.currency ?? currency;
                    const hasFxOrigin =
                      exp.currency &&
                      typeof exp.originalAmount === 'number' &&
                      exp.currency !== grpCurrency;
                    return (
                      <tr key={exp.id} className="hover:bg-[#F7F9F7] transition-colors">
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-[#68756E] whitespace-nowrap">
                          {exp.date}
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-[#202B26]">
                          <div>{exp.description}</div>
                          <div className="text-xs font-normal text-[#68756E]">
                            {exp.category} · {exp.splitType} split
                          </div>
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#68756E] whitespace-nowrap">
                          {groupsById[exp.groupId]?.name ?? 'Group'}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#202B26] whitespace-nowrap">
                          {exp.paidByName}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-[#18352D]">
                            {formatCurrency(exp.amount, grpCurrency)}
                          </div>
                          {hasFxOrigin && exp.currency && exp.originalAmount && (
                            <div className="text-[11px] text-[#68756E]">
                              {formatCurrency(exp.originalAmount, exp.currency)}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-10 px-6 text-center border border-dashed border-[#E5EBE7] bg-[#F7F9F7] rounded-lg space-y-3">
              <IconReceipt className="w-6 h-6 text-[#68756E] mx-auto" />
              <div className="space-y-1">
                <div className="text-sm font-medium text-[#202B26]">No expenses logged yet</div>
                <p className="text-xs text-[#68756E]">
                  Record your first shared expense to populate balances and transaction history.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddExpense}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg transition-colors"
              >
                <IconPlus className="w-3.5 h-3.5" />
                Add your first expense
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#18352D]">Group Spending Overview</h2>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="text-xs font-medium text-[#137C58] hover:underline"
              >
                Budgets
              </button>
            </div>
            <div className="space-y-4">
              {groups.map((grp) => {
                const grpCurrency = grp.currency ?? currency;
                const spent = sumAmounts(
                  expenses.filter((e) => e.groupId === grp.id).map((e) => e.amount)
                );
                const pct =
                  grp.budgetLimit > 0 ? Math.min(100, (spent / grp.budgetLimit) * 100) : 0;
                const status = getBudgetHealthStatus(spent, grp.budgetLimit);
                return (
                  <div key={grp.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#202B26]">
                        {grp.name}{' '}
                        <span className="font-mono text-[#68756E]">({grpCurrency})</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#68756E]">
                        {formatCurrency(spent, grpCurrency)} /{' '}
                        {formatCurrency(grp.budgetLimit, grpCurrency)}
                      </span>
                    </div>
                    <div className="h-2 bg-[#F0F4F1] border border-[#E5EBE7] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          status === 'exceeded'
                            ? 'bg-[#991B1B]'
                            : status === 'warning'
                              ? 'bg-[#B45309]'
                              : 'bg-[#137C58]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#18352D] mb-4">Recent Activity</h2>
            {recentActivity.length > 0 ? (
              <div className="divide-y divide-[#E5EBE7]">
                {recentActivity.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#202B26] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#68756E] mt-0.5">
                        {item.groupName} · {item.subtitle} · {item.date}
                      </div>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-semibold text-[#18352D] shrink-0">
                      {formatCurrency(item.amount, item.currency)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#68756E] border border-dashed border-[#E5EBE7] bg-[#F7F9F7] rounded-lg">
                Recent expense and settlement activity will appear here once recorded.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

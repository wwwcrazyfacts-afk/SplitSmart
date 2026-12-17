import React, { useEffect, useMemo, useState } from 'react';
import { IconAlert, IconBudgets, IconCheckCircle, IconSave } from './Icons';
import { DashboardSkeleton } from './SkeletonLoaders';
import { useSplitSmart } from '../context/SplitSmartContext';
import {
  EXPENSE_CATEGORIES,
  type CategoryLimits,
  type ExpenseCategory,
} from '../types/splitsmart';
import { formatCurrency, sumAmounts } from '../utils/currency';
import { getBudgetHealthStatus } from '../utils/splitEngine';
import { formatUserError } from '../utils/errorMessages';

export function BudgetsView() {
  const {
    loadingData,
    profile,
    groups,
    expenses,
    convertCurrency,
    updateProfileSettings,
    updateGroup,
  } = useSplitSmart();
  const currency = profile?.currency ?? 'INR';

  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [monthlyTarget, setMonthlyTarget] = useState(
    String(profile?.monthlyPersonalBudget ?? 15000)
  );
  const [categoryTargets, setCategoryTargets] = useState<Record<ExpenseCategory, string>>({
    Food: String(profile?.categoryLimits?.Food ?? 6000),
    Transportation: String(profile?.categoryLimits?.Transportation ?? 3000),
    Accommodation: String(profile?.categoryLimits?.Accommodation ?? 8000),
    Shopping: String(profile?.categoryLimits?.Shopping ?? 2500),
    Entertainment: String(profile?.categoryLimits?.Entertainment ?? 2000),
    Education: String(profile?.categoryLimits?.Education ?? 4000),
    Other: String(profile?.categoryLimits?.Other ?? 1500),
  });
  const [groupBudgetDrafts, setGroupBudgetDrafts] = useState<Record<string, string>>({});
  const [savingBudgets, setSavingBudgets] = useState(false);
  const [savingGroupId, setSavingGroupId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState('');
  const [budgetError, setBudgetError] = useState('');

  useEffect(() => {
    setMonthlyTarget(String(profile?.monthlyPersonalBudget ?? 15000));
    setCategoryTargets({
      Food: String(profile?.categoryLimits?.Food ?? 6000),
      Transportation: String(profile?.categoryLimits?.Transportation ?? 3000),
      Accommodation: String(profile?.categoryLimits?.Accommodation ?? 8000),
      Shopping: String(profile?.categoryLimits?.Shopping ?? 2500),
      Entertainment: String(profile?.categoryLimits?.Entertainment ?? 2000),
      Education: String(profile?.categoryLimits?.Education ?? 4000),
      Other: String(profile?.categoryLimits?.Other ?? 1500),
    });
  }, [profile]);

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const g of groups) {
      map[g.id] = String(g.budgetLimit);
    }
    setGroupBudgetDrafts(map);
  }, [groups]);

  const availableMonths = useMemo(() => {
    const months = new Set<string>([new Date().toISOString().slice(0, 7)]);
    for (const exp of expenses) {
      months.add(exp.date.slice(0, 7));
    }
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const groupsById = useMemo(() => {
    const map: Record<string, (typeof groups)[number]> = {};
    for (const g of groups) map[g.id] = g;
    return map;
  }, [groups]);

  const selectedMonthExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(selectedMonth)),
    [expenses, selectedMonth]
  );

  const selectedMonthTotal = useMemo(
    () =>
      sumAmounts(
        selectedMonthExpenses.map((e) =>
          convertCurrency(e.amount, groupsById[e.groupId]?.currency ?? currency, currency)
        )
      ),
    [selectedMonthExpenses, groupsById, currency, convertCurrency]
  );

  const spentByCategory = useMemo(() => {
    const grouped: Record<ExpenseCategory, number[]> = {
      Food: [],
      Transportation: [],
      Accommodation: [],
      Shopping: [],
      Entertainment: [],
      Education: [],
      Other: [],
    };
    for (const exp of selectedMonthExpenses) {
      const grpCurrency = groupsById[exp.groupId]?.currency ?? currency;
      grouped[exp.category].push(convertCurrency(exp.amount, grpCurrency, currency));
    }
    return {
      Food: sumAmounts(grouped.Food),
      Transportation: sumAmounts(grouped.Transportation),
      Accommodation: sumAmounts(grouped.Accommodation),
      Shopping: sumAmounts(grouped.Shopping),
      Entertainment: sumAmounts(grouped.Entertainment),
      Education: sumAmounts(grouped.Education),
      Other: sumAmounts(grouped.Other),
    };
  }, [selectedMonthExpenses, groupsById, currency, convertCurrency]);

  const handleSaveMonthlyAndCategories = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBudgets(true);
    setSavedNotice('');
    setBudgetError('');
    try {
      const parsedLimits: CategoryLimits = {};
      for (const cat of EXPENSE_CATEGORIES) {
        parsedLimits[cat] = Math.max(0, Number(categoryTargets[cat]) || 0);
      }
      await updateProfileSettings({
        monthlyPersonalBudget: Math.max(0, Number(monthlyTarget) || 0),
        categoryLimits: parsedLimits,
      });
      setSavedNotice('Monthly and category spending limits updated.');
    } catch (err) {
      setBudgetError(formatUserError(err, 'Unable to save budget settings.'));
    } finally {
      setSavingBudgets(false);
    }
  };

  const handleSaveGroupBudget = async (groupId: string) => {
    const val = Math.max(0, Number(groupBudgetDrafts[groupId]) || 0);
    setSavingGroupId(groupId);
    setSavedNotice('');
    setBudgetError('');
    try {
      await updateGroup(groupId, { budgetLimit: val });
      setSavedNotice('Group budget limit updated.');
    } catch (err) {
      setBudgetError(formatUserError(err, 'Unable to update group budget limit.'));
    } finally {
      setSavingGroupId(null);
    }
  };

  if (loadingData) {
    return <DashboardSkeleton />;
  }

  const monthlyLimitNum = Math.max(0, Number(monthlyTarget) || 0);
  const monthlyStatus = getBudgetHealthStatus(selectedMonthTotal, monthlyLimitNum);
  const monthlyPct =
    monthlyLimitNum > 0 ? Math.min(100, (selectedMonthTotal / monthlyLimitNum) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#18352D]">
            Budget Management & Spending Alerts
          </h2>
          <p className="text-xs text-[#68756E]">
            Set monthly targets, group budgets, and category caps with automatic 80% threshold
            warnings.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="budget-month-select" className="text-[#68756E]">
            Month:
          </label>
          <select
            id="budget-month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 font-mono text-xs text-[#202B26] bg-[#FFFFFF] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {budgetError && (
        <div className="p-3 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-center gap-2">
          <IconAlert className="w-4 h-4 shrink-0" />
          <span>{budgetError}</span>
        </div>
      )}

      {savedNotice && (
        <div className="p-3 bg-[#F0F4F1] border border-[#137C58]/30 rounded-lg text-xs text-[#137C58] flex items-center gap-2">
          <IconCheckCircle className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Monthly Budget Overview */}
      <form
        onSubmit={handleSaveMonthlyAndCategories}
        className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5EBE7]">
          <div>
            <h3 className="text-base font-semibold text-[#18352D]">
              Monthly Budget ({selectedMonth})
            </h3>
            <p className="text-xs text-[#68756E] mt-0.5">
              {selectedMonthExpenses.length > 0
                ? 'Tracks total group spending recorded during the selected month'
                : 'No expenses recorded in this month yet — limits will track spend automatically'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="monthly-limit-input" className="text-xs text-[#68756E]">
              Target ({currency}):
            </label>
            <input
              id="monthly-limit-input"
              type="number"
              min={0}
              step="100"
              value={monthlyTarget}
              onChange={(e) => setMonthlyTarget(e.target.value)}
              className="w-32 px-3 py-1.5 text-sm font-mono tabular-nums text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-mono tabular-nums font-semibold text-[#18352D]">
              {formatCurrency(selectedMonthTotal, currency)} spent of{' '}
              {formatCurrency(monthlyLimitNum, currency)}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                monthlyStatus === 'exceeded'
                  ? 'text-[#991B1B]'
                  : monthlyStatus === 'warning'
                    ? 'text-[#7A5912]'
                    : 'text-[#137C58]'
              }`}
            >
              {monthlyStatus === 'exceeded' ? (
                <>
                  <IconAlert className="w-3.5 h-3.5" />
                  Budget Exceeded (
                  {monthlyLimitNum > 0
                    ? ((selectedMonthTotal / monthlyLimitNum) * 100).toFixed(0)
                    : 0}
                  %)
                </>
              ) : monthlyStatus === 'warning' ? (
                <>
                  <IconAlert className="w-3.5 h-3.5" />
                  Approaching Limit ({monthlyPct.toFixed(0)}% used)
                </>
              ) : (
                <>
                  <IconCheckCircle className="w-3.5 h-3.5" />
                  Healthy ({monthlyPct.toFixed(0)}% used)
                </>
              )}
            </span>
          </div>
          <div className="h-2.5 bg-[#F0F4F1] border border-[#E5EBE7] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                monthlyStatus === 'exceeded'
                  ? 'bg-[#991B1B]'
                  : monthlyStatus === 'warning'
                    ? 'bg-[#B45309]'
                    : 'bg-[#137C58]'
              }`}
              style={{ width: `${monthlyPct}%` }}
            />
          </div>
        </div>

        {/* Category-wise Spending Limits */}
        <div className="pt-4 border-t border-[#E5EBE7] space-y-4">
          <h4 className="text-sm font-semibold text-[#18352D]">
            Category-Wise Spending Limits ({selectedMonth})
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 border border-[#E5EBE7] bg-[#F7F9F7] rounded-lg divide-y divide-[#E5EBE7]">
            {EXPENSE_CATEGORIES.map((category, idx) => {
              const limitVal = Math.max(0, Number(categoryTargets[category]) || 0);
              const spentVal = spentByCategory[category] ?? 0;
              const remainingVal = limitVal - spentVal;
              const status = getBudgetHealthStatus(spentVal, limitVal);
              const pct = limitVal > 0 ? Math.min(100, (spentVal / limitVal) * 100) : 0;

              return (
                <div
                  key={category}
                  className={`p-4 space-y-2.5 ${idx % 2 === 1 ? 'md:border-l md:border-[#E5EBE7]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#18352D]">{category}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-[#68756E]">Limit:</span>
                      <input
                        type="number"
                        min={0}
                        step="100"
                        aria-label={`${category} budget limit`}
                        value={categoryTargets[category]}
                        onChange={(e) =>
                          setCategoryTargets((prev) => ({
                            ...prev,
                            [category]: e.target.value,
                          }))
                        }
                        className="w-24 px-2 py-1 text-xs font-mono tabular-nums text-[#202B26] bg-[#FFFFFF] border border-[#E5EBE7] rounded focus:outline-none focus:border-[#137C58]"
                      />
                    </div>
                  </div>

                  <div className="h-2 bg-[#F0F4F1] border border-[#E5EBE7] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        status === 'exceeded'
                          ? 'bg-[#991B1B]'
                          : status === 'warning'
                            ? 'bg-[#B45309]'
                            : 'bg-[#137C58]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-[#68756E]">
                      Spent: {formatCurrency(spentVal, currency)} · Left:{' '}
                      {formatCurrency(remainingVal, currency)}
                    </span>
                    <span
                      className={`font-medium ${
                        status === 'exceeded'
                          ? 'text-[#991B1B]'
                          : status === 'warning'
                            ? 'text-[#7A5912]'
                            : 'text-[#137C58]'
                      }`}
                    >
                      {status === 'exceeded'
                        ? 'Exceeded'
                        : status === 'warning'
                          ? 'Approaching Limit'
                          : 'On Track'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-[#E5EBE7]">
          <button
            type="submit"
            disabled={savingBudgets}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-60"
          >
            <IconSave className="w-4 h-4" />
            {savingBudgets ? 'Saving...' : 'Save Monthly & Category Budgets'}
          </button>
        </div>
      </form>

      {/* Group Budgets */}
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[#18352D]">Group Budget Limits</h3>
          <p className="text-xs text-[#68756E]">
            Monitor and adjust cumulative spending caps for each active group
          </p>
        </div>

        {groups.length > 0 ? (
          <div className="divide-y divide-[#E5EBE7] border border-[#E5EBE7] rounded-lg bg-[#F7F9F7]">
            {groups.map((grp) => {
              const grpCurrency = grp.currency ?? currency;
              const spent = sumAmounts(
                expenses.filter((e) => e.groupId === grp.id).map((e) => e.amount)
              );
              const limitNum = grp.budgetLimit;
              const remaining = limitNum - spent;
              const status = getBudgetHealthStatus(spent, limitNum);
              const pct = limitNum > 0 ? Math.min(100, (spent / limitNum) * 100) : 0;

              return (
                <div key={grp.id} className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-[#18352D]">
                        {grp.name}{' '}
                        <span className="font-mono text-xs font-normal text-[#68756E]">
                          ({grpCurrency})
                        </span>
                      </div>
                      <div className="text-xs text-[#68756E] font-mono tabular-nums mt-0.5">
                        Spent {formatCurrency(spent, grpCurrency)} · Remaining{' '}
                        {formatCurrency(remaining, grpCurrency)}
                        {grpCurrency !== currency && (
                          <span className="ml-2">
                            (≈ {formatCurrency(convertCurrency(spent, grpCurrency, currency), currency)})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#68756E]">{grpCurrency}</span>
                      <input
                        type="number"
                        min={0}
                        step="100"
                        aria-label={`Budget for ${grp.name}`}
                        value={groupBudgetDrafts[grp.id] ?? String(grp.budgetLimit)}
                        onChange={(e) =>
                          setGroupBudgetDrafts((prev) => ({ ...prev, [grp.id]: e.target.value }))
                        }
                        className="w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#202B26] bg-[#FFFFFF] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                      />
                      <button
                        type="button"
                        disabled={savingGroupId === grp.id}
                        onClick={() => handleSaveGroupBudget(grp.id)}
                        className="px-3 py-1.5 text-xs font-medium text-[#18352D] bg-[#FFFFFF] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg disabled:opacity-60"
                      >
                        {savingGroupId === grp.id ? 'Saving...' : 'Update'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 bg-[#F0F4F1] border border-[#E5EBE7] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          status === 'exceeded'
                            ? 'bg-[#991B1B]'
                            : status === 'warning'
                              ? 'bg-[#B45309]'
                              : 'bg-[#137C58]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        status === 'exceeded'
                          ? 'text-[#991B1B]'
                          : status === 'warning'
                            ? 'text-[#7A5912]'
                            : 'text-[#137C58]'
                      }`}
                    >
                      {status === 'exceeded'
                        ? 'Budget Exceeded'
                        : status === 'warning'
                          ? 'Approaching Limit'
                          : 'Healthy'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-10 text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
            <IconBudgets className="w-6 h-6 text-[#68756E] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#202B26]">No group budgets configured</p>
            <p className="text-xs text-[#68756E] mt-1">
              Create an expense group to monitor and adjust cumulative spending caps.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { BrandMark } from './BrandMark';
import {
  IconAlert,
  IconBell,
  IconBudgets,
  IconCheckCircle,
  IconClose,
  IconDashboard,
  IconLogOut,
  IconMenu,
  IconPlus,
  IconReceipt,
  IconReports,
  IconSettings,
  IconSettlements,
  IconUsers,
} from './Icons';
import { useSplitSmart } from '../context/SplitSmartContext';
import { calculateMinimumTransactions, computeGroupBalances } from '../utils/splitEngine';
import { formatCurrency, sumAmounts } from '../utils/currency';
import type { NavTab } from './DashboardView';
import type { MemberBalance } from '../types/splitsmart';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenAddExpense: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
  [
    { id: 'dashboard', label: 'Dashboard', icon: IconDashboard },
    { id: 'groups', label: 'Groups', icon: IconUsers },
    { id: 'expenses', label: 'Expenses', icon: IconReceipt },
    { id: 'settlements', label: 'Settlements', icon: IconSettlements },
    { id: 'budgets', label: 'Budgets', icon: IconBudgets },
    { id: 'reports', label: 'Reports', icon: IconReports },
    { id: 'settings', label: 'Settings', icon: IconSettings },
  ];

interface RealNotificationItem {
  id: string;
  title: string;
  detail: string;
  targetTab: NavTab;
  severity: 'warning' | 'info';
}

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenAddExpense,
  children,
}: AppShellProps) {
  const { user, profile, groups, expenses, settlements, convertCurrency, logout } = useSplitSmart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const currency = profile?.currency ?? 'INR';
  const currentUid = user?.uid;
  const activeLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Dashboard';
  const userName = profile?.displayName || user?.displayName || 'Student User';
  const userEmail = profile?.email || user?.email || '';

  const netPosition = useMemo<number>(() => {
    if (!currentUid) return 0;
    let total = 0;
    for (const grp of groups) {
      const grpCurrency = grp.currency ?? currency;
      const grpExp = expenses.filter((e) => e.groupId === grp.id);
      const grpStl = settlements.filter((s) => s.groupId === grp.id);
      const balances: MemberBalance[] = computeGroupBalances(grp.members, grpExp, grpStl);
      const exactMatch: MemberBalance | undefined = balances.find((b) => b.memberId === currentUid);
      const memberNet = exactMatch
        ? exactMatch.netBalance
        : grp.ownerId === currentUid && balances.length > 0
          ? balances[0].netBalance
          : 0;
      total += convertCurrency(memberNet, grpCurrency, currency);
    }
    return total;
  }, [groups, expenses, settlements, currentUid, currency, convertCurrency]);

  const notifications = useMemo<RealNotificationItem[]>(() => {
    const items: RealNotificationItem[] = [];

    if (profile?.notifications?.budgetAlert !== false) {
      for (const grp of groups) {
        if (grp.budgetLimit <= 0) continue;
        const grpCurrency = grp.currency ?? currency;
        const spent = sumAmounts(
          expenses.filter((e) => e.groupId === grp.id).map((e) => e.amount)
        );
        const ratio = spent / grp.budgetLimit;
        if (ratio >= 0.8) {
          const pct = Math.round(ratio * 100);
          items.push({
            id: `budget_${grp.id}`,
            title: ratio > 1 ? `${grp.name} budget exceeded` : `${grp.name} nearing budget limit`,
            detail: `${pct}% used (${formatCurrency(spent, grpCurrency)} of ${formatCurrency(grp.budgetLimit, grpCurrency)})`,
            targetTab: 'budgets',
            severity: 'warning',
          });
        }
      }
    }

    if (profile?.notifications?.settlementReminder !== false) {
      for (const grp of groups) {
        const grpExp = expenses.filter((e) => e.groupId === grp.id);
        const grpStl = settlements.filter((s) => s.groupId === grp.id);
        const balances = computeGroupBalances(grp.members, grpExp, grpStl);
        const suggested = calculateMinimumTransactions(balances);
        if (suggested.length > 0) {
          items.push({
            id: `stl_${grp.id}`,
            title: `${grp.name} has unsettled balances`,
            detail: `${suggested.length} suggested ${suggested.length === 1 ? 'transfer' : 'transfers'} pending`,
            targetTab: 'settlements',
            severity: 'info',
          });
        }
      }
    }

    return items;
  }, [groups, expenses, settlements, profile?.notifications, currency]);

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className="min-h-screen bg-[#F7F9F7] text-[#202B26] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#FFFFFF] border-r border-[#E5EBE7]">
        <div className="h-16 px-5 flex items-center border-b border-[#E5EBE7]">
          <BrandMark size="sm" />
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap ${
                  active
                    ? 'bg-[#F0F4F1] text-[#137C58] font-semibold'
                    : 'text-[#68756E] hover:bg-[#F7F9F7] hover:text-[#202B26]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Net Balance Position Summary */}
        <div className="mx-3 mb-3 p-3.5 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg">
          <div className="text-xs text-[#68756E]">Your Net Position</div>
          {groups.length > 0 ? (
            <>
              <div
                className={`mt-1 text-base font-bold font-mono tabular-nums ${
                  netPosition > 0.01
                    ? 'text-[#137C58]'
                    : netPosition < -0.01
                      ? 'text-[#991B1B]'
                      : 'text-[#18352D]'
                }`}
              >
                {formatCurrency(netPosition, currency, { showSign: true })}
              </div>
              <div className="mt-0.5 text-xs text-[#68756E]">
                {netPosition > 0.01
                  ? 'Net owed to you'
                  : netPosition < -0.01
                    ? 'Net amount you owe'
                    : 'All balances settled'}
              </div>
            </>
          ) : (
            <div className="mt-1 text-xs text-[#68756E]">Create a group to track balances</div>
          )}
        </div>

        <div className="p-4 border-t border-[#E5EBE7] space-y-3">
          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            className="w-full flex items-center gap-3 text-left hover:bg-[#F7F9F7] p-1.5 -m-1.5 rounded-lg transition-colors duration-150"
          >
            <div className="w-8 h-8 rounded-full bg-[#18352D] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials || 'SS'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#202B26] truncate">{userName}</div>
              <div className="text-xs text-[#68756E] truncate">{userEmail}</div>
            </div>
          </button>
          <button
            type="button"
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#68756E] bg-[#F7F9F7] border border-[#E5EBE7] hover:text-[#202B26] rounded-lg transition-colors duration-150"
          >
            <IconLogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#18352D]/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-[#FFFFFF] border-r border-[#E5EBE7] flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E5EBE7]">
              <BrandMark size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-[#68756E] hover:text-[#202B26] min-h-[40px] min-w-[40px] inline-flex items-center justify-center"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>
            <nav aria-label="Mobile workspace navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-[#F0F4F1] text-[#137C58] font-semibold'
                        : 'text-[#68756E] hover:bg-[#F7F9F7]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E5EBE7] space-y-3">
              <div className="text-xs text-[#68756E] flex items-center justify-between">
                <span>Net Position</span>
                <span className="font-mono tabular-nums font-semibold text-[#202B26]">
                  {groups.length > 0
                    ? formatCurrency(netPosition, currency, { showSign: true })
                    : '—'}
                </span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-[#68756E] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg"
              >
                <IconLogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-[#FFFFFF] border-b border-[#E5EBE7] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 text-[#202B26] hover:bg-[#F7F9F7] rounded-lg min-h-[40px] min-w-[40px] inline-flex items-center justify-center"
            >
              <IconMenu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#68756E] hidden sm:inline">SplitSmart</span>
              <span className="text-[#68756E] hidden sm:inline">/</span>
              <span className="font-semibold text-[#18352D]">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 relative">
            <span className="hidden md:inline text-xs font-mono text-[#68756E]">
              {currency} · {groups.length} {groups.length === 1 ? 'group' : 'groups'}
            </span>

            {/* Real Alerts & Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-expanded={notificationsOpen}
                aria-label="View notifications"
                className="relative p-2 text-[#68756E] hover:text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg transition-colors duration-150 min-h-[38px] min-w-[38px] inline-flex items-center justify-center"
              >
                <IconBell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="ml-1 text-xs font-mono font-semibold text-[#137C58]">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setNotificationsOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl shadow-[0_12px_32px_rgba(24,53,45,0.08)] z-20 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E5EBE7] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#18352D]">Notifications</span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotificationsOpen(false);
                          onSelectTab('settings');
                        }}
                        className="text-xs text-[#137C58] hover:underline"
                      >
                        Preferences
                      </button>
                    </div>
                    {notifications.length > 0 ? (
                      <div className="divide-y divide-[#E5EBE7] max-h-72 overflow-y-auto">
                        {notifications.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setNotificationsOpen(false);
                              onSelectTab(item.targetTab);
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-[#F7F9F7] flex items-start gap-2.5 transition-colors"
                          >
                            {item.severity === 'warning' ? (
                              <IconAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                            ) : (
                              <IconCheckCircle className="w-4 h-4 text-[#137C58] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#202B26]">
                                {item.title}
                              </div>
                              <div className="text-xs text-[#68756E] mt-0.5">{item.detail}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 text-center space-y-1.5">
                        <IconBell className="w-5 h-5 text-[#68756E] mx-auto" />
                        <div className="text-xs font-semibold text-[#202B26]">
                          No notifications
                        </div>
                        <p className="text-xs text-[#68756E]">
                          Budget alerts and pending settlement reminders will appear here when
                          triggered by your group activity.
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={groups.length === 0}
              onClick={onOpenAddExpense}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <IconPlus className="w-4 h-4" />
              <span>Add Expense</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}

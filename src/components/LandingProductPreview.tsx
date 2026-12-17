import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  IconArrowRight,
  IconBudgets,
  IconCheck,
  IconDivide,
  IconGlobe,
  IconPercent,
  IconReceipt,
  IconSettlements,
  IconSliders,
} from './Icons';

type ExplainerTab = 'split' | 'balances' | 'budgets';
type SplitModePreview = 'equal' | 'custom' | 'percentage';
type BudgetScopePreview = 'monthly' | 'group' | 'category';

interface LandingProductPreviewProps {
  onGetStarted: () => void;
}

const EASE_CURVE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const TABS: Array<{
  id: ExplainerTab;
  label: string;
  icon: typeof IconReceipt;
}> = [
  { id: 'split', label: 'Split expenses', icon: IconReceipt },
  { id: 'balances', label: 'Understand balances', icon: IconSettlements },
  { id: 'budgets', label: 'Manage budgets', icon: IconBudgets },
];

export function LandingProductPreview({ onGetStarted }: LandingProductPreviewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<ExplainerTab>('split');
  const [splitMode, setSplitMode] = useState<SplitModePreview>('equal');
  const [budgetScope, setBudgetScope] = useState<BudgetScopePreview>('monthly');

  const tabContentTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: EASE_CURVE };

  return (
    <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl overflow-hidden shadow-[0_8px_28px_rgba(24,53,45,0.04)]">
      {/* Top Interactive Tab Bar */}
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[#E5EBE7] bg-[#F7F9F7]/70">
        <div className="flex items-center justify-between gap-3 mb-3">
          <span className="text-xs font-semibold text-[#18352D]">
            See how SplitSmart works
          </span>
          <span className="text-xs text-[#68756E] hidden sm:inline">
            Interactive guide
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Product capabilities overview"
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 p-1 bg-[#EBF0EC] rounded-lg"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`relative sm:flex-auto flex items-center justify-center gap-1.5 px-2.5 lg:px-3 py-2 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[40px] ${
                  isActive
                    ? 'bg-[#FFFFFF] text-[#18352D] shadow-xs'
                    : 'text-[#68756E] hover:text-[#202B26]'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-[#137C58]' : 'text-[#68756E]'
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Panel */}
      <div className="p-5 sm:p-6 min-h-[340px] flex flex-col justify-between bg-[#FFFFFF]">
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === 'split' && (
            <motion.div
              key="split"
              role="tabpanel"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={tabContentTransition}
              className="space-y-5"
            >
              <div>
                <h2 className="text-base font-semibold text-[#18352D]">
                  Choose how each bill is divided
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#68756E] leading-relaxed">
                  Switch between equal, custom, or percentage splits depending on what your group
                  shared.
                </p>
              </div>

              {/* Split Method Selector */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'equal' as const, label: 'Equal', icon: IconDivide },
                  { id: 'custom' as const, label: 'Custom', icon: IconSliders },
                  { id: 'percentage' as const, label: 'Percentage', icon: IconPercent },
                ].map((mode) => {
                  const ModeIcon = mode.icon;
                  const selected = splitMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setSplitMode(mode.id)}
                      className={`flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg border text-xs font-medium transition-colors duration-150 whitespace-nowrap min-h-[40px] ${
                        selected
                          ? 'bg-[#137C58] text-white border-[#137C58]'
                          : 'bg-[#F7F9F7] text-[#202B26] border-[#E5EBE7] hover:border-[#137C58]/50'
                      }`}
                    >
                      <ModeIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Visual Split Explanation */}
              <div className="bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#18352D]">
                    {splitMode === 'equal'
                      ? 'Shared evenly across everyone included'
                      : splitMode === 'custom'
                        ? 'Exact itemized amounts per friend'
                        : 'Proportional split totaling 100%'}
                  </span>
                  <span className="text-[#137C58] font-medium">
                    {splitMode === 'equal'
                      ? 'Even shares'
                      : splitMode === 'custom'
                        ? 'Matches bill total'
                        : '100% allocated'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      label: 'Member 1',
                      equalRatio: 1,
                      customRatio: 0.88,
                      pctRatio: 0.76,
                      equalNote: 'Standard share',
                      customNote: 'Main dish + shared item',
                      pctNote: 'Larger room share',
                    },
                    {
                      label: 'Member 2',
                      equalRatio: 1,
                      customRatio: 0.56,
                      pctRatio: 0.52,
                      equalNote: 'Standard share',
                      customNote: 'Shared starter only',
                      pctNote: 'Standard room share',
                    },
                    {
                      label: 'Member 3',
                      equalRatio: 1,
                      customRatio: 0.16,
                      pctRatio: 0.28,
                      equalNote: 'Standard share',
                      customNote: 'Excluded from extras',
                      pctNote: 'Shared utility share',
                    },
                  ].map((row) => {
                    const ratio =
                      splitMode === 'equal'
                        ? row.equalRatio
                        : splitMode === 'custom'
                          ? row.customRatio
                          : row.pctRatio;
                    const note =
                      splitMode === 'equal'
                        ? row.equalNote
                        : splitMode === 'custom'
                          ? row.customNote
                          : row.pctNote;

                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#202B26]">{row.label}</span>
                          <span className="text-[#68756E]">{note}</span>
                        </div>
                        <div className="h-2 w-full bg-[#E5EBE7] rounded-sm overflow-hidden">
                          <motion.div
                            className="h-full w-full bg-[#137C58] rounded-sm origin-left"
                            initial={false}
                            animate={{ scaleX: ratio }}
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { duration: 0.25, ease: EASE_CURVE }
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2.5 text-xs text-[#68756E]">
                <IconGlobe className="w-4 h-4 text-[#137C58] shrink-0" />
                <span>
                  Traveling abroad? Record bills in local currency and convert to your group&apos;s
                  currency automatically.
                </span>
              </div>
            </motion.div>
          )}

          {activeTab === 'balances' && (
            <motion.div
              key="balances"
              role="tabpanel"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={tabContentTransition}
              className="space-y-5"
            >
              <div>
                <h2 className="text-base font-semibold text-[#18352D]">
                  How balances and repayments work
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#68756E] leading-relaxed">
                  SplitSmart compares what you paid with your share of every bill, then combines
                  debts into the fewest transfers.
                </p>
              </div>

              {/* Step-by-Step Balance Flow */}
              <div className="space-y-2.5">
                <div className="p-3.5 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg flex items-start gap-3">
                  <span className="w-6 h-6 rounded-md bg-[#FFFFFF] border border-[#E5EBE7] font-mono text-xs font-semibold text-[#137C58] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="text-xs leading-relaxed">
                    <div className="font-semibold text-[#18352D]">
                      Paid minus your fair share
                    </div>
                    <p className="text-[#68756E] mt-0.5">
                      Each expense adds to what the payer covered and assigns every participant
                      their chosen share.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg flex items-start gap-3">
                  <span className="w-6 h-6 rounded-md bg-[#FFFFFF] border border-[#E5EBE7] font-mono text-xs font-semibold text-[#137C58] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="text-xs leading-relaxed flex-1">
                    <div className="font-semibold text-[#18352D]">
                      Clear net position per person
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div className="px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E5EBE7]">
                        <div className="font-medium text-[#137C58]">Paid more</div>
                        <div className="text-[#68756E]">Money to receive</div>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E5EBE7]">
                        <div className="font-medium text-[#18352D]">Paid less</div>
                        <div className="text-[#68756E]">Amount owed</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg flex items-start gap-3">
                  <span className="w-6 h-6 rounded-md bg-[#FFFFFF] border border-[#E5EBE7] font-mono text-xs font-semibold text-[#137C58] flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="text-xs leading-relaxed">
                    <div className="font-semibold text-[#18352D]">
                      Direct suggested repayments
                    </div>
                    <p className="text-[#68756E] mt-0.5">
                      Instead of paying back everyone bill by bill, members settle through direct
                      one-to-one transfers.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'budgets' && (
            <motion.div
              key="budgets"
              role="tabpanel"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={tabContentTransition}
              className="space-y-5"
            >
              <div>
                <h2 className="text-base font-semibold text-[#18352D]">
                  Set limits and catch overspending early
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#68756E] leading-relaxed">
                  Configure spending limits where you need them and watch your actual expenses stay
                  within range.
                </p>
              </div>

              {/* Interactive Budget Scope Switcher */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'monthly' as const, label: 'Monthly' },
                  { id: 'group' as const, label: 'Per group' },
                  { id: 'category' as const, label: 'By category' },
                ].map((scope) => {
                  const selected = budgetScope === scope.id;
                  return (
                    <button
                      key={scope.id}
                      type="button"
                      onClick={() => setBudgetScope(scope.id)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors duration-150 whitespace-nowrap min-h-[38px] ${
                        selected
                          ? 'bg-[#137C58] text-white border-[#137C58]'
                          : 'bg-[#F7F9F7] text-[#202B26] border-[#E5EBE7] hover:border-[#137C58]/50'
                      }`}
                    >
                      {scope.label}
                    </button>
                  );
                })}
              </div>

              <div className="bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg p-4 space-y-3.5">
                <div className="text-xs text-[#202B26] leading-relaxed">
                  <span className="font-semibold text-[#18352D] block mb-0.5">
                    {budgetScope === 'monthly'
                      ? 'Personal monthly spending target'
                      : budgetScope === 'group'
                        ? 'Dedicated cap for a trip or apartment'
                        : 'Category-specific spending limits'}
                  </span>
                  {budgetScope === 'monthly'
                    ? 'Compare your share of all shared expenses each month against one overall budget.'
                    : budgetScope === 'group'
                      ? 'Set a combined budget per group so weekend trips and shared flats stay on track.'
                      : 'Track Food, Travel, Accommodation, and Supplies separately with individual limits.'}
                </div>

                {/* Clear Threshold Guide */}
                <div className="pt-3 border-t border-[#E5EBE7] space-y-2">
                  <div className="text-xs font-medium text-[#68756E]">
                    Automatic budget status indicators
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2 bg-[#FFFFFF] border border-[#E5EBE7] rounded-md">
                      <div className="h-1.5 w-full bg-[#137C58] rounded-sm mb-1.5" />
                      <div className="font-semibold text-[#137C58]">On track</div>
                      <div className="text-[#68756E] mt-0.5">Under 80%</div>
                    </div>
                    <div className="p-2 bg-[#FFFFFF] border border-[#E5EBE7] rounded-md">
                      <div className="h-1.5 w-full bg-[#B7791F] rounded-sm mb-1.5" />
                      <div className="font-semibold text-[#7A5912]">Heads-up</div>
                      <div className="text-[#68756E] mt-0.5">At 80%</div>
                    </div>
                    <div className="p-2 bg-[#FFFFFF] border border-[#E5EBE7] rounded-md">
                      <div className="h-1.5 w-full bg-[#991B1B] rounded-sm mb-1.5" />
                      <div className="font-semibold text-[#991B1B]">Over limit</div>
                      <div className="text-[#68756E] mt-0.5">Past 100%</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#68756E]">
                <IconCheck className="w-4 h-4 text-[#137C58] shrink-0" />
                <span>Updates automatically as new expenses are recorded in your groups.</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Action Footer */}
        <div className="mt-5 pt-4 border-t border-[#E5EBE7] flex items-center justify-between gap-4">
          <span className="text-xs text-[#68756E]">
            Ready to organize your next shared bill?
          </span>
          <button
            type="button"
            onClick={onGetStarted}
            className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#137C58] hover:text-[#0F6648] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span>Start a group</span>
            <IconArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

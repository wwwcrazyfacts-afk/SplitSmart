import React, { useMemo, useState } from 'react';
import {
  IconAlert,
  IconArrowRight,
  IconCheckCircle,
  IconClose,
  IconDownload,
  IconInfo,
  IconPlus,
} from './Icons';
import { TableSkeleton } from './SkeletonLoaders';
import { useSplitSmart } from '../context/SplitSmartContext';
import { formatCurrency, sumAmounts } from '../utils/currency';
import { calculateMinimumTransactions, computeGroupBalances } from '../utils/splitEngine';
import { exportSettlementsCsv } from '../utils/csvExport';
import { formatUserError } from '../utils/errorMessages';
import { BLUEPRINT_LIMITS, type CurrencyCode, type SuggestedTransaction } from '../types/splitsmart';

export function SettlementsView() {
  const {
    loadingData,
    profile,
    groups,
    expenses,
    settlements,
    convertCurrency,
    recordSettlement,
  } = useSplitSmart();
  const homeCurrency = profile?.currency ?? 'INR';

  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');

  const [pendingSettlement, setPendingSettlement] = useState<{
    groupId: string;
    groupName: string;
    groupCurrency: CurrencyCode;
    tx: SuggestedTransaction;
  } | null>(null);
  const [confirmAmount, setConfirmAmount] = useState('');
  const [confirmNote, setConfirmNote] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [confirming, setConfirming] = useState(false);

  const [customOpen, setCustomOpen] = useState(false);
  const [customGroupId, setCustomGroupId] = useState('');
  const [customFromId, setCustomFromId] = useState('');
  const [customToId, setCustomToId] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [customDate, setCustomDate] = useState(new Date().toISOString().slice(0, 10));
  const [customNote, setCustomNote] = useState('');
  const [customError, setCustomError] = useState('');

  const [justSettledMsg, setJustSettledMsg] = useState('');

  const eligibleGroups = useMemo(
    () => groups.filter((g) => g.members.length >= 2),
    [groups]
  );

  const groupsById = useMemo(() => {
    const map: Record<string, (typeof groups)[number]> = {};
    for (const g of groups) map[g.id] = g;
    return map;
  }, [groups]);

  const visibleGroups = useMemo(
    () => (selectedGroupId === 'all' ? groups : groups.filter((g) => g.id === selectedGroupId)),
    [groups, selectedGroupId]
  );

  const perGroupSettlementData = useMemo(() => {
    return visibleGroups.map((group) => {
      const groupCurrency = group.currency ?? homeCurrency;
      const grpExpenses = expenses.filter((e) => e.groupId === group.id);
      const grpSettlements = settlements.filter((s) => s.groupId === group.id);
      const balances = computeGroupBalances(group.members, grpExpenses, grpSettlements);
      const suggested = calculateMinimumTransactions(balances);
      return {
        group,
        groupCurrency,
        balances,
        suggested,
      };
    });
  }, [visibleGroups, expenses, settlements, homeCurrency]);

  const allDebtors = useMemo(() => {
    return perGroupSettlementData.flatMap((d) =>
      d.balances
        .filter((b) => b.netBalance < -0.01)
        .map((b) => ({
          ...b,
          groupName: d.group.name,
          groupId: d.group.id,
          groupCurrency: d.groupCurrency,
        }))
    );
  }, [perGroupSettlementData]);

  const allCreditors = useMemo(() => {
    return perGroupSettlementData.flatMap((d) =>
      d.balances
        .filter((b) => b.netBalance > 0.01)
        .map((b) => ({
          ...b,
          groupName: d.group.name,
          groupId: d.group.id,
          groupCurrency: d.groupCurrency,
        }))
    );
  }, [perGroupSettlementData]);

  const allSuggested = useMemo(
    () =>
      perGroupSettlementData.flatMap((d) =>
        d.suggested.map((tx) => ({
          groupId: d.group.id,
          groupName: d.group.name,
          groupCurrency: d.groupCurrency,
          tx,
        }))
      ),
    [perGroupSettlementData]
  );

  const reconciliationSummary = useMemo(() => {
    const distinctCurrencies = new Set(perGroupSettlementData.map((d) => d.groupCurrency));
    if (distinctCurrencies.size <= 1) {
      const summaryCurrency =
        Array.from(distinctCurrencies)[0] ?? homeCurrency;
      return {
        currency: summaryCurrency,
        isConverted: false,
        totalDebits: sumAmounts(allDebtors.map((d) => Math.abs(d.netBalance))),
        totalCredits: sumAmounts(allCreditors.map((c) => c.netBalance)),
        totalTransfers: sumAmounts(allSuggested.map((s) => s.tx.amount)),
      };
    }

    return {
      currency: homeCurrency,
      isConverted: true,
      totalDebits: sumAmounts(
        allDebtors.map((d) =>
          convertCurrency(Math.abs(d.netBalance), d.groupCurrency, homeCurrency)
        )
      ),
      totalCredits: sumAmounts(
        allCreditors.map((c) => convertCurrency(c.netBalance, c.groupCurrency, homeCurrency))
      ),
      totalTransfers: sumAmounts(
        allSuggested.map((s) => convertCurrency(s.tx.amount, s.groupCurrency, homeCurrency))
      ),
    };
  }, [perGroupSettlementData, allDebtors, allCreditors, allSuggested, homeCurrency, convertCurrency]);

  const filteredHistory = useMemo(
    () =>
      selectedGroupId === 'all'
        ? settlements
        : settlements.filter((s) => s.groupId === selectedGroupId),
    [settlements, selectedGroupId]
  );

  const openMarkPaidModal = (
    groupId: string,
    groupName: string,
    groupCurrency: CurrencyCode,
    tx: SuggestedTransaction
  ) => {
    setPendingSettlement({ groupId, groupName, groupCurrency, tx });
    setConfirmAmount(String(tx.amount));
    setConfirmNote(`Settled ${groupName} balance`);
    setConfirmError('');
  };

  const handleConfirmSuggestedSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSettlement) return;
    const amt = Number(confirmAmount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setConfirmError('Enter a valid settlement amount greater than zero.');
      return;
    }

    setConfirming(true);
    setConfirmError('');
    try {
      await recordSettlement({
        groupId: pendingSettlement.groupId,
        fromMemberId: pendingSettlement.tx.fromMemberId,
        fromMemberName: pendingSettlement.tx.fromMemberName,
        toMemberId: pendingSettlement.tx.toMemberId,
        toMemberName: pendingSettlement.tx.toMemberName,
        amount: Number(amt.toFixed(2)),
        currency: pendingSettlement.groupCurrency,
        settledAt: new Date().toISOString().slice(0, 10),
        note: confirmNote.trim() || `Confirmed settlement in ${pendingSettlement.groupName}`,
      });
      setJustSettledMsg(
        `Confirmed ${formatCurrency(amt, pendingSettlement.groupCurrency)} settlement from ${pendingSettlement.tx.fromMemberName} to ${pendingSettlement.tx.toMemberName}.`
      );
      setPendingSettlement(null);
    } catch (err) {
      setConfirmError(formatUserError(err, 'Unable to record settlement.'));
    } finally {
      setConfirming(false);
    }
  };

  const openCustomSettlement = () => {
    const preferred =
      selectedGroupId !== 'all'
        ? eligibleGroups.find((g) => g.id === selectedGroupId)
        : undefined;
    const initialGroup = preferred ?? eligibleGroups[0];
    if (!initialGroup) return;
    setCustomGroupId(initialGroup.id);
    setCustomFromId(initialGroup.members[1]?.id ?? initialGroup.members[0]?.id ?? '');
    setCustomToId(initialGroup.members[0]?.id ?? '');
    setCustomAmount('');
    setCustomDate(new Date().toISOString().slice(0, 10));
    setCustomNote('');
    setCustomError('');
    setCustomOpen(true);
  };

  const customGroup =
    eligibleGroups.find((g) => g.id === customGroupId) ?? eligibleGroups[0];
  const customGroupCurrency: CurrencyCode = customGroup?.currency ?? homeCurrency;

  const handleRecordCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError('');
    if (!customGroup) return;
    if (!customFromId || !customToId || customFromId === customToId) {
      setCustomError('Select two different group members.');
      return;
    }
    const amt = Number(customAmount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setCustomError('Enter a valid amount greater than zero.');
      return;
    }
    const fromMem = customGroup.members.find((m) => m.id === customFromId);
    const toMem = customGroup.members.find((m) => m.id === customToId);
    if (!fromMem || !toMem) return;

    setConfirming(true);
    try {
      await recordSettlement({
        groupId: customGroup.id,
        fromMemberId: fromMem.id,
        fromMemberName: fromMem.name,
        toMemberId: toMem.id,
        toMemberName: toMem.name,
        amount: Number(amt.toFixed(2)),
        currency: customGroupCurrency,
        settledAt: customDate,
        note: customNote.trim() || 'Confirmed manual settlement',
      });
      setJustSettledMsg(
        `Confirmed ${formatCurrency(amt, customGroupCurrency)} settlement from ${fromMem.name} to ${toMem.name}.`
      );
      setCustomOpen(false);
    } catch (err) {
      setCustomError(formatUserError(err, 'Unable to record settlement.'));
    } finally {
      setConfirming(false);
    }
  };

  if (loadingData) {
    return <TableSkeleton rows={5} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#18352D]">
            Settlements & Balance Reconciliation
          </h2>
          <p className="text-xs text-[#68756E]">
            Review who owes whom, minimum suggested transfers in each group&apos;s currency, and
            verified settlement records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            aria-label="Filter settlements by group"
            className="px-3 py-2 text-xs text-[#202B26] bg-[#FFFFFF] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
          >
            <option value="all">All Groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.currency ?? homeCurrency})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={filteredHistory.length === 0}
            onClick={() => exportSettlementsCsv(filteredHistory, groupsById, homeCurrency)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18352D] bg-[#FFFFFF] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <IconDownload className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={eligibleGroups.length === 0}
            onClick={openCustomSettlement}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <IconPlus className="w-3.5 h-3.5" />
            Record Payment
          </button>
        </div>
      </div>

      {/* Transparency Notice */}
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-[#68756E]">
        <IconInfo className="w-4 h-4 text-[#137C58] shrink-0" />
        <span>
          SplitSmart calculates settlement balances and does not process bank transfers. Mark a
          settlement as paid only after confirming the offline transfer.
        </span>
      </div>

      {justSettledMsg && (
        <div className="p-3 bg-[#F0F4F1] border border-[#137C58]/30 rounded-lg text-xs text-[#137C58] flex items-center gap-2">
          <IconCheckCircle className="w-4 h-4 shrink-0" />
          <span>{justSettledMsg}</span>
        </div>
      )}

      {/* Who Owes vs Who Should Receive */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <h3 className="text-base font-semibold text-[#18352D] mb-1">Who Owes Money</h3>
          <p className="text-xs text-[#68756E] mb-4">Members with negative net group balances</p>
          {allDebtors.length > 0 ? (
            <div className="divide-y divide-[#E5EBE7]">
              {allDebtors.map((d) => (
                <div
                  key={`${d.groupId}_${d.memberId}`}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <div>
                    <div className="font-medium text-[#18352D]">{d.memberName}</div>
                    <div className="text-xs text-[#68756E]">
                      {d.groupName} ({d.groupCurrency})
                    </div>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#991B1B]">
                    Owes {formatCurrency(Math.abs(d.netBalance), d.groupCurrency)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
              <p className="text-sm font-medium text-[#202B26]">
                {groups.length === 0 ? 'No groups yet' : 'No unsettled balances'}
              </p>
              <p className="text-xs text-[#68756E] mt-1">
                {groups.length === 0
                  ? 'Create a group and add expenses to see balances.'
                  : 'All member balances are currently settled.'}
              </p>
            </div>
          )}
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
          <h3 className="text-base font-semibold text-[#18352D] mb-1">Who Should Receive Money</h3>
          <p className="text-xs text-[#68756E] mb-4">Members owed reimbursements</p>
          {allCreditors.length > 0 ? (
            <div className="divide-y divide-[#E5EBE7]">
              {allCreditors.map((c) => (
                <div
                  key={`${c.groupId}_${c.memberId}`}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <div>
                    <div className="font-medium text-[#18352D]">{c.memberName}</div>
                    <div className="text-xs text-[#68756E]">
                      {c.groupName} ({c.groupCurrency})
                    </div>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#137C58]">
                    Receives {formatCurrency(c.netBalance, c.groupCurrency)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
              <p className="text-sm font-medium text-[#202B26]">No pending reimbursements</p>
              <p className="text-xs text-[#68756E] mt-1">
                Positive net balances appear here when a member covers shared bills.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Suggested Minimum Transactions */}
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-[#18352D]">
            Suggested Minimum Transactions ({allSuggested.length})
          </h3>
          <p className="text-xs text-[#68756E]">
            Optimized transfers that settle every group balance with the fewest payments · Total owed{' '}
            <span className="font-mono tabular-nums font-medium text-[#18352D]">
              {formatCurrency(reconciliationSummary.totalDebits, reconciliationSummary.currency)}
            </span>{' '}
            reconciles with{' '}
            <span className="font-mono tabular-nums font-medium text-[#18352D]">
              {formatCurrency(reconciliationSummary.totalCredits, reconciliationSummary.currency)}
            </span>{' '}
            to receive
            {reconciliationSummary.isConverted
              ? ` (converted to ${reconciliationSummary.currency})`
              : ''}
          </p>
        </div>

        {allSuggested.length > 0 ? (
          <div className="overflow-x-auto border border-[#E5EBE7] rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                  <th className="py-2.5 px-4">Group</th>
                  <th className="py-2.5 px-4">Suggested Transfer</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {allSuggested.map(({ groupId, groupName, groupCurrency, tx }, idx) => (
                  <tr
                    key={`${groupId}_${tx.fromMemberId}_${tx.toMemberId}_${idx}`}
                    className="hover:bg-[#F7F9F7]"
                  >
                    <td className="py-3 px-4 text-xs text-[#68756E] whitespace-nowrap">
                      {groupName} <span className="font-mono">({groupCurrency})</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-2 font-medium text-[#18352D]">
                        <span>{tx.fromMemberName}</span>
                        <IconArrowRight className="w-3.5 h-3.5 text-[#68756E]" />
                        <span>{tx.toMemberName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#18352D] whitespace-nowrap">
                      {formatCurrency(tx.amount, groupCurrency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openMarkPaidModal(groupId, groupName, groupCurrency, tx)}
                        className="px-3 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg"
                      >
                        Mark as Paid
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-sm text-[#68756E] border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
            {groups.length === 0
              ? 'Create a group with two or more members to compute minimum transfers.'
              : 'All balances are completely settled across the selected scope.'}
          </div>
        )}
      </div>

      {/* Settlement History */}
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6">
        <h3 className="text-base font-semibold text-[#18352D] mb-1">Settlement History</h3>
        <p className="text-xs text-[#68756E] mb-4">
          User-confirmed offline settlements recorded across your groups (no bank transfers processed)
        </p>

        {filteredHistory.length > 0 ? (
          <div className="overflow-x-auto border border-[#E5EBE7] rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Group</th>
                  <th className="py-2.5 px-4">From</th>
                  <th className="py-2.5 px-4">To</th>
                  <th className="py-2.5 px-4">Note</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBE7] text-sm">
                {filteredHistory.map((item) => {
                  const stlCurrency =
                    item.currency ?? groupsById[item.groupId]?.currency ?? homeCurrency;
                  return (
                    <tr key={item.id} className="hover:bg-[#F7F9F7]">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#68756E] whitespace-nowrap">
                        {item.settledAt}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#68756E] whitespace-nowrap">
                        {groupsById[item.groupId]?.name ?? 'Group'}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#18352D] whitespace-nowrap">
                        {item.fromMemberName}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#18352D] whitespace-nowrap">
                        {item.toMemberName}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#68756E]">
                        {item.note || 'Recorded offline settlement'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#137C58] whitespace-nowrap">
                        {formatCurrency(item.amount, stlCurrency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7] px-4">
            <p className="text-sm font-medium text-[#202B26]">No settlements recorded yet</p>
            <p className="text-xs text-[#68756E] mt-1">
              When a member marks an offline reimbursement as paid, it appears in this log.
            </p>
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal for Suggested Settlement */}
      {pendingSettlement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18352D]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmSuggestedSettlement}
            className="w-full max-w-md bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <IconCheckCircle className="w-5 h-5 text-[#137C58] shrink-0" />
                <h3 className="text-base font-semibold text-[#18352D]">
                  Confirm Settlement Recording
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingSettlement(null)}
                aria-label="Close confirmation"
                className="p-1 text-[#68756E] hover:text-[#18352D]"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#68756E] leading-relaxed">
              Confirm that{' '}
              <strong className="text-[#18352D]">{pendingSettlement.tx.fromMemberName}</strong>{' '}
              paid <strong className="text-[#18352D]">{pendingSettlement.tx.toMemberName}</strong>{' '}
              for {pendingSettlement.groupName}. SplitSmart records confirmed payments and does not
              execute bank transfers.
            </p>

            {confirmError && (
              <div className="p-2.5 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-center gap-2">
                <IconAlert className="w-4 h-4 shrink-0" />
                <span>{confirmError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#18352D] mb-1">
                  Amount Settled ({pendingSettlement.groupCurrency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={confirmAmount}
                  onChange={(e) => setConfirmAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#18352D] mb-1">
                  Reference Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.MAX_SETTLEMENT_NOTE}
                  placeholder="e.g., Paid via UPI or Cash"
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5EBE7]">
              <button
                type="button"
                disabled={confirming}
                onClick={() => setPendingSettlement(null)}
                className="px-4 py-2 text-sm font-medium text-[#18352D] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={confirming}
                className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-60"
              >
                {confirming ? 'Recording...' : 'Confirm Payment Received'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Custom Settlement Modal */}
      {customOpen && customGroup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18352D]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleRecordCustom}
            className="w-full max-w-md bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#E5EBE7]">
              <h3 className="text-base font-bold text-[#18352D]">Record Offline Settlement</h3>
              <button
                type="button"
                onClick={() => setCustomOpen(false)}
                aria-label="Close modal"
                className="p-1 text-[#68756E] hover:text-[#18352D]"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            {customError && (
              <div className="p-2.5 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-center gap-2">
                <IconAlert className="w-4 h-4 shrink-0" />
                <span>{customError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">Group</label>
              <select
                value={customGroup.id}
                onChange={(e) => {
                  const g = eligibleGroups.find((item) => item.id === e.target.value);
                  setCustomGroupId(e.target.value);
                  if (g) {
                    setCustomFromId(g.members[1]?.id ?? g.members[0]?.id ?? '');
                    setCustomToId(g.members[0]?.id ?? '');
                  }
                }}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              >
                {eligibleGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.currency ?? homeCurrency})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#18352D] mb-1">Paid By</label>
                <select
                  value={customFromId}
                  onChange={(e) => setCustomFromId(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                >
                  {customGroup.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#18352D] mb-1">Received By</label>
                <select
                  value={customToId}
                  onChange={(e) => setCustomToId(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                >
                  {customGroup.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#18352D] mb-1">
                  Amount ({customGroupCurrency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="300"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#18352D] mb-1">Date</label>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">
                Reference Note (Optional)
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.MAX_SETTLEMENT_NOTE}
                placeholder="e.g., Cash handed over or UPI ref"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                className="w-full px-3 py-2 text-xs text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5EBE7]">
              <button
                type="button"
                disabled={confirming}
                onClick={() => setCustomOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#18352D] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={confirming}
                className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-60"
              >
                {confirming ? 'Recording...' : 'Confirm & Record'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

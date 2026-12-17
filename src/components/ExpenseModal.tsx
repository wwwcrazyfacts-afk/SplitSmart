import React, { useEffect, useMemo, useState } from 'react';
import { IconAlert, IconClose, IconPaperclip, IconRotateCcw, IconTrash } from './Icons';
import {
  BLUEPRINT_LIMITS,
  EXPENSE_CATEGORIES,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type Expense,
  type ExpenseCategory,
  type Group,
  type SplitType,
} from '../types/splitsmart';
import {
  calculateCustomSplits,
  calculateEqualSplits,
  calculatePercentageSplits,
} from '../utils/splitEngine';
import { convertWithExchangeRate, formatCurrency } from '../utils/currency';
import { formatUserError } from '../utils/errorMessages';
import { useSplitSmart } from '../context/SplitSmartContext';

interface ExpenseModalProps {
  open: boolean;
  groups: Group[];
  defaultGroupId?: string;
  editingExpense?: Expense | null;
  currency: CurrencyCode;
  onClose: () => void;
}

export function ExpenseModal({
  open,
  groups,
  defaultGroupId,
  editingExpense,
  currency,
  onClose,
}: ExpenseModalProps) {
  const {
    addExpense,
    editExpense,
    attachReceiptPreview,
    fxSnapshot,
    fxRefreshing,
    refreshFxRates,
    getExchangeRate,
  } = useSplitSmart();

  const [groupId, setGroupId] = useState('');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [expenseCurrency, setExpenseCurrency] = useState<CurrencyCode>(currency);
  const [exchangeRateStr, setExchangeRateStr] = useState('1');
  const [customRateEdited, setCustomRateEdited] = useState(false);

  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidById, setPaidById] = useState('');
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [percentValues, setPercentValues] = useState<Record<string, string>>({});
  const [receiptName, setReceiptName] = useState('');
  const [receiptSize, setReceiptSize] = useState<number | undefined>(undefined);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === groupId) ?? groups[0] ?? null,
    [groups, groupId]
  );

  const groupCurrency: CurrencyCode = selectedGroup?.currency ?? currency;
  const isForeignCurrency = expenseCurrency !== groupCurrency;

  const distributeEvenly = (
    membersList: Group['members'],
    activeIds: string[],
    totalVal: number
  ) => {
    const active = membersList.filter((m) => activeIds.includes(m.id));
    const eq = calculateEqualSplits(totalVal > 0 ? totalVal : 0, active);
    const cMap: Record<string, string> = {};
    const pMap: Record<string, string> = {};

    const count = active.length;
    const basePct = count > 0 ? Math.floor((100 / count) * 100) / 100 : 0;
    const remPct = count > 0 ? Number((100 - basePct * count).toFixed(2)) : 0;

    membersList.forEach((m) => {
      const idx = active.findIndex((a) => a.id === m.id);
      if (idx === -1) {
        cMap[m.id] = '0';
        pMap[m.id] = '0';
      } else {
        const eqItem = eq.splits.find((s) => s.memberId === m.id);
        cMap[m.id] = eqItem ? String(eqItem.amount) : '0';
        pMap[m.id] =
          idx === 0 ? String(Number((basePct + remPct).toFixed(2))) : String(basePct);
      }
    });
    setCustomValues(cMap);
    setPercentValues(pMap);
  };

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');

    if (editingExpense) {
      const grp = groups.find((g) => g.id === editingExpense.groupId) ?? groups[0];
      const baseCur: CurrencyCode = grp?.currency ?? currency;
      const origCur: CurrencyCode = editingExpense.currency ?? baseCur;
      const origAmt = editingExpense.originalAmount ?? editingExpense.amount;
      const appliedRate =
        editingExpense.exchangeRate ??
        (origCur === baseCur ? 1 : getExchangeRate(origCur, baseCur));

      setGroupId(editingExpense.groupId);
      setDescription(editingExpense.description);
      setAmountStr(String(origAmt));
      setExpenseCurrency(origCur);
      setExchangeRateStr(String(appliedRate));
      setCustomRateEdited(Boolean(editingExpense.exchangeRate));
      setCategory(editingExpense.category);
      setDate(editingExpense.date);
      setPaidById(editingExpense.paidById);
      setSplitType(editingExpense.splitType);
      setSelectedMemberIds(editingExpense.splits.map((s) => s.memberId));
      const cMap: Record<string, string> = {};
      const pMap: Record<string, string> = {};
      for (const m of grp?.members ?? []) {
        const match = editingExpense.splits.find((s) => s.memberId === m.id);
        cMap[m.id] = match ? String(match.amount) : '0';
        pMap[m.id] =
          match?.percentage !== undefined
            ? String(match.percentage)
            : match
              ? String(Number(((match.amount / editingExpense.amount) * 100).toFixed(2)))
              : '0';
      }
      setCustomValues(cMap);
      setPercentValues(pMap);
      setReceiptName(editingExpense.receiptName ?? '');
      setReceiptSize(editingExpense.receiptSize);
      setReceiptPreviewUrl(null);
      setNotes(editingExpense.notes ?? '');
      return;
    }

    const initialGroup = groups.find((g) => g.id === defaultGroupId) ?? groups[0];
    const baseCur: CurrencyCode = initialGroup?.currency ?? currency;
    if (initialGroup) {
      setGroupId(initialGroup.id);
      setPaidById(initialGroup.members[0]?.id ?? '');
      const ids = initialGroup.members.map((m) => m.id);
      setSelectedMemberIds(ids);
      distributeEvenly(initialGroup.members, ids, 0);
    }
    setDescription('');
    setAmountStr('');
    setExpenseCurrency(baseCur);
    setExchangeRateStr('1');
    setCustomRateEdited(false);
    setCategory('Food');
    setDate(new Date().toISOString().slice(0, 10));
    setSplitType('equal');
    setReceiptName('');
    setReceiptSize(undefined);
    setReceiptPreviewUrl(null);
    setNotes('');
  }, [open, editingExpense, defaultGroupId, groups, currency]);

  const rawAmountNum = Number(amountStr);
  const rateNum = Number(exchangeRateStr);

  const convertedGroupAmount = useMemo(() => {
    if (!Number.isFinite(rawAmountNum) || rawAmountNum <= 0) return 0;
    if (!isForeignCurrency) return Number(rawAmountNum.toFixed(2));
    if (!Number.isFinite(rateNum) || rateNum <= 0) return 0;
    return convertWithExchangeRate(rawAmountNum, rateNum);
  }, [rawAmountNum, isForeignCurrency, rateNum]);

  const handleGroupChange = (newGroupId: string) => {
    setGroupId(newGroupId);
    const grp = groups.find((g) => g.id === newGroupId);
    if (!grp) return;
    const nextBase: CurrencyCode = grp.currency ?? currency;
    setExpenseCurrency(nextBase);
    setExchangeRateStr('1');
    setCustomRateEdited(false);
    setPaidById(grp.members[0]?.id ?? '');
    const ids = grp.members.map((m) => m.id);
    setSelectedMemberIds(ids);
    distributeEvenly(grp.members, ids, Number(amountStr) || 0);
  };

  const handleExpenseCurrencyChange = (nextCurrency: CurrencyCode) => {
    setExpenseCurrency(nextCurrency);
    setCustomRateEdited(false);
    const nextRate = nextCurrency === groupCurrency ? 1 : getExchangeRate(nextCurrency, groupCurrency);
    setExchangeRateStr(String(nextRate));
  };

  const handleUseLiveRate = async () => {
    setCustomRateEdited(false);
    const fresh = await refreshFxRates();
    const fromUsd = expenseCurrency === 'USD' ? 1 : fresh.rates[expenseCurrency];
    const toUsd = groupCurrency === 'USD' ? 1 : fresh.rates[groupCurrency];
    if (fromUsd && toUsd) {
      const nextRate = expenseCurrency === groupCurrency ? 1 : Number((toUsd / fromUsd).toFixed(6));
      setExchangeRateStr(String(nextRate));
    }
  };

  const handleSplitTypeChange = (nextType: SplitType) => {
    setSplitType(nextType);
    if (
      selectedGroup &&
      !editingExpense &&
      (nextType === 'custom' || nextType === 'percentage')
    ) {
      const currentCustomSum = selectedMemberIds.reduce(
        (s, id) => s + (Number(customValues[id]) || 0),
        0
      );
      if (nextType === 'custom' && currentCustomSum === 0) {
        distributeEvenly(selectedGroup.members, selectedMemberIds, convertedGroupAmount);
      }
    }
  };

  const toggleParticipant = (memberId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const splitPreview = useMemo(() => {
    if (!selectedGroup) return { valid: false, splits: [], error: 'Select a group.' };
    const participants = selectedGroup.members.filter((m) => selectedMemberIds.includes(m.id));
    if (splitType === 'equal') {
      return calculateEqualSplits(convertedGroupAmount, participants);
    }
    if (splitType === 'custom') {
      return calculateCustomSplits(
        convertedGroupAmount,
        participants.map((m) => ({
          memberId: m.id,
          memberName: m.name,
          amount: Number(customValues[m.id] || 0),
        }))
      );
    }
    return calculatePercentageSplits(
      convertedGroupAmount,
      participants.map((m) => ({
        memberId: m.id,
        memberName: m.name,
        percentage: Number(percentValues[m.id] || 0),
      }))
    );
  }, [selectedGroup, selectedMemberIds, splitType, convertedGroupAmount, customValues, percentValues]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Receipt file must be 10 MB or smaller.');
      return;
    }
    setReceiptName(file.name.slice(0, BLUEPRINT_LIMITS.MAX_RECEIPT_NAME));
    setReceiptSize(file.size);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setReceiptPreviewUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setReceiptPreviewUrl(null);
    }
  };

  const clearReceipt = () => {
    setReceiptName('');
    setReceiptSize(undefined);
    setReceiptPreviewUrl(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!selectedGroup) {
      setErrorMsg('Create or select a group first.');
      return;
    }
    if (description.trim().length < 1) {
      setErrorMsg('Enter an expense description.');
      return;
    }
    if (!Number.isFinite(rawAmountNum) || rawAmountNum <= 0 || rawAmountNum > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setErrorMsg('Enter a valid amount greater than zero.');
      return;
    }
    if (
      isForeignCurrency &&
      (!Number.isFinite(rateNum) || rateNum <= 0 || rateNum > BLUEPRINT_LIMITS.MAX_EXCHANGE_RATE)
    ) {
      setErrorMsg('Enter a valid positive exchange rate.');
      return;
    }
    if (convertedGroupAmount <= 0 || convertedGroupAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setErrorMsg('Converted amount exceeds valid ledger bounds.');
      return;
    }
    if (!date) {
      setErrorMsg('Select a valid expense date.');
      return;
    }
    const payer = selectedGroup.members.find((m) => m.id === paidById);
    if (!payer) {
      setErrorMsg('Select who paid for this expense.');
      return;
    }
    if (!splitPreview.valid) {
      setErrorMsg(splitPreview.error || 'Please fix split amounts.');
      return;
    }

    setSaving(true);
    try {
      if (editingExpense) {
        await editExpense(editingExpense.groupId, editingExpense.id, {
          description: description.trim(),
          amount: convertedGroupAmount,
          currency: isForeignCurrency ? expenseCurrency : null,
          originalAmount: isForeignCurrency ? Number(rawAmountNum.toFixed(2)) : null,
          exchangeRate: isForeignCurrency ? Number(rateNum.toFixed(6)) : null,
          category,
          date,
          paidById: payer.id,
          paidByName: payer.name,
          splitType,
          splits: splitPreview.splits,
          receiptName: receiptName || null,
          receiptSize: receiptSize ?? null,
          notes: notes.trim() || null,
        });
        if (receiptPreviewUrl) attachReceiptPreview(editingExpense.id, receiptPreviewUrl);
      } else {
        const newId = await addExpense({
          groupId: selectedGroup.id,
          description: description.trim(),
          amount: convertedGroupAmount,
          ...(isForeignCurrency
            ? {
                currency: expenseCurrency,
                originalAmount: Number(rawAmountNum.toFixed(2)),
                exchangeRate: Number(rateNum.toFixed(6)),
              }
            : {}),
          category,
          date,
          paidById: payer.id,
          paidByName: payer.name,
          splitType,
          splits: splitPreview.splits,
          receiptName: receiptName || undefined,
          receiptSize,
          notes: notes.trim() || undefined,
        });
        if (receiptPreviewUrl) attachReceiptPreview(newId, receiptPreviewUrl);
      }
      onClose();
    } catch (err) {
      setErrorMsg(formatUserError(err, 'Unable to save expense.'));
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const customSum = selectedMemberIds.reduce((s, id) => s + (Number(customValues[id]) || 0), 0);
  const pctSum = selectedMemberIds.reduce((s, id) => s + (Number(percentValues[id]) || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18352D]/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 my-8 space-y-5 shadow-lg">
        <div className="flex items-center justify-between pb-3 border-b border-[#E5EBE7]">
          <div>
            <h2 className="text-lg font-bold text-[#18352D]">
              {editingExpense ? 'Edit Expense' : 'Add Shared Expense'}
            </h2>
            <p className="text-xs text-[#68756E] mt-0.5">
              Enter bills in any currency — shares reconcile cleanly in the group&apos;s{' '}
              <span className="font-mono font-semibold text-[#18352D]">{groupCurrency}</span>{' '}
              ledger.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close expense modal"
            className="p-1.5 text-[#68756E] hover:text-[#18352D] rounded-md"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-start gap-2">
            <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">Group</label>
              <select
                value={selectedGroup?.id ?? ''}
                disabled={Boolean(editingExpense)}
                onChange={(e) => handleGroupChange(e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58] disabled:bg-[#F0F4F1]"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.currency ?? currency})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-[#18352D] mb-1">Description</label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.MAX_EXPENSE_DESC}
                placeholder="e.g., Shinkansen Tickets, Hostel Dinner"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#18352D] mb-1">Bill Currency</label>
              <select
                value={expenseCurrency}
                onChange={(e) => handleExpenseCurrencyChange(e.target.value as CurrencyCode)}
                aria-label="Expense currency"
                className="w-full px-3 py-2 text-sm font-mono text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#18352D] mb-1">
                Amount ({expenseCurrency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="1200"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              />
            </div>
          </div>

          {/* Automatic Exchange Rate Conversion Strip */}
          {isForeignCurrency && (
            <div className="p-3.5 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#18352D]">
                  Automatic FX Conversion ({expenseCurrency} → {groupCurrency})
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-[#68756E]">
                    {customRateEdited
                      ? 'Custom rate'
                      : fxSnapshot.source === 'live'
                        ? 'Live market rate'
                        : fxSnapshot.source === 'cached'
                          ? 'Cached FX rate'
                          : 'Reference fallback rate'}
                  </span>
                  <button
                    type="button"
                    onClick={handleUseLiveRate}
                    disabled={fxRefreshing}
                    className="inline-flex items-center gap-1 font-medium text-[#137C58] hover:underline disabled:opacity-50"
                  >
                    <IconRotateCcw className="w-3 h-3" />
                    {fxRefreshing ? 'Refreshing...' : 'Refresh live rate'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-[#68756E] whitespace-nowrap">
                    1 {expenseCurrency} =
                  </span>
                  <input
                    type="number"
                    step="0.000001"
                    min="0.000001"
                    aria-label="Exchange rate"
                    value={exchangeRateStr}
                    onChange={(e) => {
                      setCustomRateEdited(true);
                      setExchangeRateStr(e.target.value);
                    }}
                    className="w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#202B26] bg-[#FFFFFF] border border-[#E5EBE7] rounded-md focus:outline-none focus:border-[#137C58]"
                  />
                  <span className="font-mono text-[#18352D] font-medium">{groupCurrency}</span>
                </div>

                <div className="sm:text-right text-xs">
                  <span className="text-[#68756E]">Converted group total: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#137C58]">
                    {formatCurrency(convertedGroupAmount, groupCurrency)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">Paid By</label>
              <select
                value={paidById}
                onChange={(e) => setPaidById(e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              >
                {(selectedGroup?.members ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Split Method */}
          <div className="pt-2 border-t border-[#E5EBE7] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-[#18352D]">
                  Split Method & Participants ({groupCurrency})
                </span>
                {selectedGroup && (splitType === 'custom' || splitType === 'percentage') && (
                  <button
                    type="button"
                    onClick={() =>
                      distributeEvenly(
                        selectedGroup.members,
                        selectedMemberIds,
                        convertedGroupAmount
                      )
                    }
                    className="text-xs font-medium text-[#137C58] hover:underline"
                  >
                    Distribute evenly
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#F0F4F1] border border-[#E5EBE7] rounded-lg">
                {(['equal', 'custom', 'percentage'] as SplitType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleSplitTypeChange(type)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize whitespace-nowrap shrink-0 ${
                      splitType === type
                        ? 'bg-[#FFFFFF] text-[#18352D] border border-[#E5EBE7]'
                        : 'text-[#68756E] hover:text-[#18352D]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="border border-[#E5EBE7] rounded-lg divide-y divide-[#E5EBE7]">
              {(selectedGroup?.members ?? []).map((member) => {
                const included = selectedMemberIds.includes(member.id);
                const computed = splitPreview.splits.find((s) => s.memberId === member.id);

                return (
                  <div
                    key={member.id}
                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <label className="inline-flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={included}
                        onChange={() => toggleParticipant(member.id)}
                        className="w-4 h-4 accent-[#137C58] rounded"
                      />
                      <span className={included ? 'text-[#18352D] font-medium' : 'text-[#68756E]'}>
                        {member.name}
                      </span>
                    </label>

                    <div className="flex items-center gap-3">
                      {included && splitType === 'custom' && (
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          aria-label={`Custom amount for ${member.name}`}
                          value={customValues[member.id] ?? '0'}
                          onChange={(e) =>
                            setCustomValues((prev) => ({ ...prev, [member.id]: e.target.value }))
                          }
                          className="w-28 px-2.5 py-1 text-xs font-mono tabular-nums text-right text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-md focus:outline-none focus:border-[#137C58]"
                        />
                      )}

                      {included && splitType === 'percentage' && (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            aria-label={`Percentage for ${member.name}`}
                            value={percentValues[member.id] ?? '0'}
                            onChange={(e) =>
                              setPercentValues((prev) => ({
                                ...prev,
                                [member.id]: e.target.value,
                              }))
                            }
                            className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums text-right text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-md focus:outline-none focus:border-[#137C58]"
                          />
                          <span className="text-xs text-[#68756E]">%</span>
                        </div>
                      )}

                      <span className="w-24 text-right font-mono tabular-nums text-xs font-medium text-[#18352D]">
                        {included && computed ? formatCurrency(computed.amount, groupCurrency) : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={splitPreview.valid ? 'text-[#137C58]' : 'text-[#7A5912]'}>
                {splitPreview.valid
                  ? `Split verified — matches ${formatCurrency(convertedGroupAmount, groupCurrency)}.`
                  : convertedGroupAmount > 0
                    ? splitPreview.error
                    : 'Enter expense amount to preview shares.'}
              </span>
              {splitType === 'custom' && convertedGroupAmount > 0 && (
                <span className="font-mono tabular-nums text-[#68756E]">
                  Allocated: {formatCurrency(customSum, groupCurrency)} /{' '}
                  {formatCurrency(convertedGroupAmount, groupCurrency)}
                </span>
              )}
              {splitType === 'percentage' && (
                <span className="font-mono tabular-nums text-[#68756E]">
                  Total: {pctSum.toFixed(2)}% / 100.00%
                </span>
              )}
            </div>
          </div>

          {/* Optional Receipt & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5EBE7]">
            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">
                Optional Receipt (Image or PDF)
              </label>
              <div className="flex items-center gap-2">
                <label className="flex-1 min-w-0 flex items-center justify-between px-3 py-2 text-xs text-[#68756E] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg cursor-pointer hover:bg-[#F0F4F1]">
                  <span className="inline-flex items-center gap-2 truncate">
                    <IconPaperclip className="w-3.5 h-3.5 text-[#137C58] shrink-0" />
                    <span className="truncate">{receiptName || 'Attach receipt file'}</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
                {receiptName && (
                  <button
                    type="button"
                    onClick={clearReceipt}
                    aria-label="Remove receipt"
                    className="p-2 text-[#68756E] hover:text-[#991B1B] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg"
                  >
                    <IconTrash className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">Notes (Optional)</label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.MAX_EXPENSE_NOTES}
                placeholder="Context or invoice reference"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5EBE7]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-[#18352D] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingExpense ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

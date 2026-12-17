import React, { useEffect, useState } from 'react';
import { IconAlert, IconInfo, IconLogOut, IconRotateCcw, IconSave } from './Icons';
import { LegalModal, type LegalDocType } from './LegalModal';
import { useSplitSmart } from '../context/SplitSmartContext';
import { BLUEPRINT_LIMITS, SUPPORTED_CURRENCIES, type CurrencyCode } from '../types/splitsmart';
import { formatCurrency } from '../utils/currency';
import { formatUserError } from '../utils/errorMessages';

const FX_PREVIEW_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'JPY', 'INR', 'SGD'];

export function SettingsView() {
  const {
    user,
    profile,
    fxSnapshot,
    fxRefreshing,
    refreshFxRates,
    getExchangeRate,
    updateProfileSettings,
    sendResetPassword,
    logout,
  } = useSplitSmart();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [university, setUniversity] = useState(profile?.university ?? '');
  const [currency, setCurrency] = useState<CurrencyCode>(profile?.currency ?? 'INR');
  const [expenseAdded, setExpenseAdded] = useState(profile?.notifications?.expenseAdded ?? true);
  const [settlementReminder, setSettlementReminder] = useState(
    profile?.notifications?.settlementReminder ?? true
  );
  const [budgetAlert, setBudgetAlert] = useState(profile?.notifications?.budgetAlert ?? true);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setUniversity(profile.university ?? '');
    setCurrency(profile.currency);
    setExpenseAdded(profile.notifications?.expenseAdded ?? true);
    setSettlementReminder(profile.notifications?.settlementReminder ?? true);
    setBudgetAlert(profile.notifications?.budgetAlert ?? true);
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    if (displayName.trim().length < 2) {
      setErrorMsg('Display name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      await updateProfileSettings({
        displayName: displayName.trim().slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
        university: university.trim().slice(0, BLUEPRINT_LIMITS.MAX_UNIVERSITY),
        currency,
        notifications: {
          expenseAdded,
          settlementReminder,
          budgetAlert,
        },
      });
      setStatusMsg('Profile and preferences saved.');
    } catch (err) {
      setErrorMsg(formatUserError(err, 'Unable to save settings.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    setStatusMsg('');
    setErrorMsg('');
    if (!user?.email) {
      setErrorMsg('Sign in with an email account to request a password reset.');
      return;
    }
    try {
      await sendResetPassword(user.email);
      setStatusMsg(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setErrorMsg(formatUserError(err, 'Unable to send password reset email.'));
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#18352D]">Profile & Settings</h2>
        <p className="text-xs text-[#68756E]">
          Manage your student profile, home display currency, live FX rate cache, and alert
          preferences.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-center gap-2">
          <IconAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 bg-[#F0F4F1] border border-[#137C58]/30 rounded-lg text-xs text-[#137C58] flex items-center gap-2">
          <IconInfo className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-6"
      >
        {/* User Profile */}
        <div className="space-y-4">
          <h3 className="text-base font-semibold text-[#18352D]">User Profile</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">Full Name</label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.MAX_DISPLAY_NAME}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={profile?.email ?? user?.email ?? ''}
                className="w-full px-3 py-2 text-sm bg-[#F0F4F1] text-[#68756E] border border-[#E5EBE7] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">
                College / University
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.MAX_UNIVERSITY}
                placeholder="e.g., NIT Karnataka, IIT Delhi"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18352D] mb-1">
                Home Display Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}): {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Live Exchange Rate Snapshot */}
        <div className="pt-5 border-t border-[#E5EBE7] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#18352D]">
                Multi-Currency Exchange Rates
              </h3>
              <p className="text-xs text-[#68756E] mt-0.5">
                Used to convert international group budgets and cross-currency reports into{' '}
                <span className="font-mono font-semibold text-[#18352D]">{currency}</span> · Source:{' '}
                {fxSnapshot.source} ({fxSnapshot.updatedAt})
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshFxRates()}
              disabled={fxRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18352D] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              <IconRotateCcw className="w-3.5 h-3.5 text-[#137C58]" />
              {fxRefreshing ? 'Updating...' : 'Refresh Rates'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {FX_PREVIEW_CURRENCIES.filter((code) => code !== currency).map((code) => {
              const rate = getExchangeRate(code, currency);
              return (
                <div
                  key={code}
                  className="px-3 py-2 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg flex items-center justify-between"
                >
                  <span className="font-mono text-[#68756E]">1 {code}</span>
                  <span className="font-mono tabular-nums font-semibold text-[#18352D]">
                    {formatCurrency(rate, currency)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="pt-5 border-t border-[#E5EBE7] space-y-3">
          <h3 className="text-base font-semibold text-[#18352D]">Notification Preferences</h3>
          <div className="space-y-2.5 text-sm">
            <label className="flex items-center justify-between py-2 cursor-pointer">
              <div>
                <div className="font-medium text-[#18352D]">New Expense Alerts</div>
                <div className="text-xs text-[#68756E]">
                  Notify when a roommate or group member logs a shared bill
                </div>
              </div>
              <input
                type="checkbox"
                checked={expenseAdded}
                onChange={(e) => setExpenseAdded(e.target.checked)}
                className="w-4 h-4 accent-[#137C58]"
              />
            </label>

            <label className="flex items-center justify-between py-2 cursor-pointer">
              <div>
                <div className="font-medium text-[#18352D]">Settlement Reminders</div>
                <div className="text-xs text-[#68756E]">
                  Highlight pending settlements inside your notification inbox
                </div>
              </div>
              <input
                type="checkbox"
                checked={settlementReminder}
                onChange={(e) => setSettlementReminder(e.target.checked)}
                className="w-4 h-4 accent-[#137C58]"
              />
            </label>

            <label className="flex items-center justify-between py-2 cursor-pointer">
              <div>
                <div className="font-medium text-[#18352D]">Budget Threshold Warnings</div>
                <div className="text-xs text-[#68756E]">
                  Warn when group or category spending reaches 80% of its cap
                </div>
              </div>
              <input
                type="checkbox"
                checked={budgetAlert}
                onChange={(e) => setBudgetAlert(e.target.checked)}
                className="w-4 h-4 accent-[#137C58]"
              />
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-[#E5EBE7]">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-60"
          >
            <IconSave className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Account Settings */}
      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-[#18352D]">Account & Workspace Actions</h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handlePasswordReset}
            className="px-4 py-2 text-xs font-medium text-[#18352D] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg"
          >
            Send Password Reset Email
          </button>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#991B1B] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg"
          >
            <IconLogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#E5EBE7] flex flex-wrap items-center gap-5 text-xs text-[#68756E]">
          <button
            type="button"
            onClick={() => setLegalDoc('tos')}
            className="hover:text-[#18352D] hover:underline underline-offset-4"
          >
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => setLegalDoc('privacy')}
            className="hover:text-[#18352D] hover:underline underline-offset-4"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => setLegalDoc('about')}
            className="hover:text-[#18352D] hover:underline underline-offset-4"
          >
            About SplitSmart
          </button>
        </div>
      </div>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}

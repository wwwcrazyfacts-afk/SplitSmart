import React, { useMemo, useState } from 'react';
import { useSplitSmart } from '../context/SplitSmartContext';
import {
  BLUEPRINT_LIMITS,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type Group,
  type GroupMember,
} from '../types/splitsmart';
import { formatCurrency, sumAmounts } from '../utils/currency';
import { formatUserError } from '../utils/errorMessages';
import {
  calculateMinimumTransactions,
  computeGroupBalances,
  getBudgetHealthStatus,
} from '../utils/splitEngine';
import { ConfirmDialog } from './ConfirmDialog';
import { generateSafeId } from '../services/firestoreService';
import {
  IconAlert,
  IconArrowRight,
  IconClose,
  IconEdit,
  IconPlus,
  IconTrash,
  IconUserMinus,
  IconUserPlus,
  IconUsers,
} from './Icons';
import { GroupsSkeleton } from './SkeletonLoaders';

interface GroupsViewProps {
  externalCreateOpen?: boolean;
  onCloseExternalCreate?: () => void;
  onAddExpenseForGroup: (groupId: string) => void;
  onOpenSettlements?: () => void;
}

export function GroupsView({
  externalCreateOpen = false,
  onCloseExternalCreate,
  onAddExpenseForGroup,
  onOpenSettlements,
}: GroupsViewProps) {
  const {
    user,
    loadingData,
    profile,
    groups,
    expenses,
    settlements,
    convertCurrency,
    createGroup,
    updateGroup,
    deleteGroup,
  } = useSplitSmart();

  const homeCurrency = profile?.currency ?? 'INR';
  const currentUid = user?.uid;

  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [detailTab, setDetailTab] = useState<'members' | 'expenses' | 'settlements'>('members');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [groupCurrency, setGroupCurrency] = useState<CurrencyCode>(homeCurrency);
  const [budgetLimit, setBudgetLimit] = useState('10000');
  const [draftMembers, setDraftMembers] = useState<GroupMember[]>([]);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [inlineMemberName, setInlineMemberName] = useState('');
  const [inlineMemberEmail, setInlineMemberEmail] = useState('');
  const [inlineError, setInlineError] = useState('');
  const [actionError, setActionError] = useState('');

  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<Group | null>(null);
  const [confirmRemoveMember, setConfirmRemoveMember] = useState<{
    group: Group;
    member: GroupMember;
    balance: number;
  } | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) ?? groups[0] ?? null,
    [groups, selectedGroupId]
  );

  const activeCurrency: CurrencyCode = activeGroup?.currency ?? homeCurrency;
  const isFormModalOpen = modalOpen || externalCreateOpen;

  const openCreateModal = () => {
    setEditingGroup(null);
    setName('');
    setDescription('');
    setGroupCurrency(homeCurrency);
    setBudgetLimit('10000');
    const ownerEmail = (profile?.email || user?.email || '').trim();
    const me: GroupMember = {
      id: currentUid || 'mem_owner',
      name: profile?.displayName || user?.displayName || 'You',
      role: 'admin',
      ...(ownerEmail ? { email: ownerEmail } : {}),
      ...(currentUid ? { uid: currentUid } : {}),
    };
    setDraftMembers([me]);
    setNewMemberName('');
    setNewMemberEmail('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (group: Group) => {
    setEditingGroup(group);
    setName(group.name);
    setDescription(group.description);
    setGroupCurrency(group.currency ?? homeCurrency);
    setBudgetLimit(String(group.budgetLimit));
    setDraftMembers(group.members);
    setNewMemberName('');
    setNewMemberEmail('');
    setFormError('');
    setModalOpen(true);
  };

  const closeFormModal = () => {
    setModalOpen(false);
    onCloseExternalCreate?.();
  };

  React.useEffect(() => {
    if (externalCreateOpen && !modalOpen) {
      setEditingGroup(null);
      setName('');
      setDescription('');
      setGroupCurrency(homeCurrency);
      setBudgetLimit('10000');
      const ownerEmail = (profile?.email || user?.email || '').trim();
      const me: GroupMember = {
        id: currentUid || 'mem_owner',
        name: profile?.displayName || user?.displayName || 'You',
        role: 'admin',
        ...(ownerEmail ? { email: ownerEmail } : {}),
        ...(currentUid ? { uid: currentUid } : {}),
      };
      setDraftMembers([me]);
      setNewMemberName('');
      setNewMemberEmail('');
      setFormError('');
    }
  }, [externalCreateOpen, modalOpen, currentUid, profile, user, homeCurrency]);

  const handleAddDraftMember = () => {
    setFormError('');
    const trimmed = newMemberName.trim();
    if (!trimmed) {
      setFormError('Enter a member name before adding.');
      return;
    }
    if (draftMembers.length >= BLUEPRINT_LIMITS.MAX_GROUP_MEMBERS) {
      setFormError(`Groups support up to ${BLUEPRINT_LIMITS.MAX_GROUP_MEMBERS} members.`);
      return;
    }
    const cleanEmail = newMemberEmail.trim().slice(0, BLUEPRINT_LIMITS.MAX_EMAIL);
    setDraftMembers((prev) => [
      ...prev,
      {
        id: generateSafeId('mem'),
        name: trimmed.slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
        role: 'member',
        ...(cleanEmail ? { email: cleanEmail } : {}),
      },
    ]);
    setNewMemberName('');
    setNewMemberEmail('');
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (name.trim().length < 2) {
      setFormError('Group name must be at least 2 characters.');
      return;
    }
    const budgetNum = Number(budgetLimit);
    if (!Number.isFinite(budgetNum) || budgetNum < 0) {
      setFormError('Enter a valid non-negative group budget.');
      return;
    }
    if (draftMembers.length === 0) {
      setFormError('Group must have at least one member.');
      return;
    }

    setSaving(true);
    try {
      if (editingGroup) {
        await updateGroup(editingGroup.id, {
          name: name.trim(),
          description: description.trim(),
          currency: groupCurrency,
          budgetLimit: budgetNum,
          members: draftMembers,
        });
      } else {
        const newId = await createGroup({
          name: name.trim(),
          description: description.trim(),
          currency: groupCurrency,
          members: draftMembers,
          budgetLimit: budgetNum,
        });
        setSelectedGroupId(newId);
      }
      closeFormModal();
    } catch (err) {
      setFormError(formatUserError(err, 'Unable to save group.'));
    } finally {
      setSaving(false);
    }
  };

  const handleAddMemberInline = async (group: Group) => {
    setInlineError('');
    const trimmed = inlineMemberName.trim();
    if (!trimmed) {
      setInlineError('Enter a member name.');
      return;
    }
    if (group.members.length >= BLUEPRINT_LIMITS.MAX_GROUP_MEMBERS) {
      setInlineError(`Maximum ${BLUEPRINT_LIMITS.MAX_GROUP_MEMBERS} members reached.`);
      return;
    }
    const cleanEmail = inlineMemberEmail.trim().slice(0, BLUEPRINT_LIMITS.MAX_EMAIL);
    const updatedMembers: GroupMember[] = [
      ...group.members,
      {
        id: generateSafeId('mem'),
        name: trimmed.slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
        role: 'member',
        ...(cleanEmail ? { email: cleanEmail } : {}),
      },
    ];
    try {
      await updateGroup(group.id, { members: updatedMembers });
      setInlineMemberName('');
      setInlineMemberEmail('');
    } catch (err) {
      setInlineError(formatUserError(err, 'Failed to add member.'));
    }
  };

  const handleToggleRole = async (group: Group, memberId: string) => {
    setActionError('');
    const updated = group.members.map((m) =>
      m.id === memberId ? { ...m, role: m.role === 'admin' ? ('member' as const) : ('admin' as const) } : m
    );
    try {
      await updateGroup(group.id, { members: updated });
    } catch (err) {
      setActionError(formatUserError(err, 'Unable to update member role.'));
    }
  };

  const activeExpenses = useMemo(
    () => (activeGroup ? expenses.filter((e) => e.groupId === activeGroup.id) : []),
    [activeGroup, expenses]
  );

  const activeSettlements = useMemo(
    () => (activeGroup ? settlements.filter((s) => s.groupId === activeGroup.id) : []),
    [activeGroup, settlements]
  );

  const activeBalances = useMemo(
    () =>
      activeGroup
        ? computeGroupBalances(activeGroup.members, activeExpenses, activeSettlements)
        : [],
    [activeGroup, activeExpenses, activeSettlements]
  );

  const activeSuggested = useMemo(
    () => calculateMinimumTransactions(activeBalances),
    [activeBalances]
  );

  const canManageActiveGroup = Boolean(
    activeGroup && activeGroup.ownerId === currentUid
  );

  if (loadingData) {
    return <GroupsSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#18352D]">Expense Groups</h2>
          <p className="text-xs text-[#68756E]">
            Organize roommates, international trips, friends, and project teams with per-group base
            currencies and budgets.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg whitespace-nowrap shrink-0"
        >
          <IconPlus className="w-4 h-4" />
          Create Group
        </button>
      </div>

      {actionError && (
        <div className="p-3 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-center gap-2">
          <IconAlert className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#F0F4F1] border border-[#E5EBE7] flex items-center justify-center mx-auto">
            <IconUsers className="w-5 h-5 text-[#137C58]" />
          </div>
          <h3 className="text-base font-semibold text-[#18352D]">
            Your shared expenses start here.
          </h3>
          <p className="text-sm text-[#68756E] max-w-md mx-auto">
            Create a group for your hostel roommates, international trip, or college project team to
            track shared bills and balances.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg"
          >
            <IconPlus className="w-4 h-4" />
            Create your first group
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Group List */}
          <div className="lg:col-span-4 space-y-2.5">
            {groups.map((grp) => {
              const grpCurrency = grp.currency ?? homeCurrency;
              const grpExpenses = expenses.filter((e) => e.groupId === grp.id);
              const spent = sumAmounts(grpExpenses.map((e) => e.amount));
              const isSelected = activeGroup?.id === grp.id;
              const status = getBudgetHealthStatus(spent, grp.budgetLimit);

              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setSelectedGroupId(grp.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-[#FFFFFF] border-[#137C58] ring-1 ring-[#137C58]'
                      : 'bg-[#FFFFFF] border-[#E5EBE7] hover:border-[#137C58]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-[#18352D]">{grp.name}</div>
                    <span className="text-xs font-mono tabular-nums font-medium text-[#18352D]">
                      {formatCurrency(spent, grpCurrency)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#68756E] line-clamp-1">
                    {grp.description || 'Shared expense group'}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-[#68756E]">
                    <span>
                      {grp.members.length} members · {grpExpenses.length} expenses ·{' '}
                      <span className="font-mono text-[#18352D]">{grpCurrency}</span>
                    </span>
                    <span
                      className={
                        status === 'exceeded'
                          ? 'text-[#991B1B] font-medium'
                          : status === 'warning'
                            ? 'text-[#7A5912] font-medium'
                            : 'text-[#137C58] font-medium'
                      }
                    >
                      {status === 'exceeded'
                        ? 'Over budget'
                        : status === 'warning'
                          ? 'Near limit'
                          : 'On track'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Group Detail */}
          {activeGroup && (
            <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5EBE7]">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-xl font-bold text-[#18352D]">{activeGroup.name}</h3>
                    <span className="text-xs font-mono font-semibold text-[#137C58]">
                      Base: {activeCurrency}
                    </span>
                  </div>
                  <p className="text-sm text-[#68756E] mt-1">
                    {activeGroup.description || 'No description provided.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAddExpenseForGroup(activeGroup.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg whitespace-nowrap shrink-0"
                  >
                    <IconPlus className="w-3.5 h-3.5" />
                    Add Expense
                  </button>
                  {canManageActiveGroup && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(activeGroup)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18352D] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg whitespace-nowrap shrink-0"
                      >
                        <IconEdit className="w-3.5 h-3.5" />
                        Edit Group
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteGroup(activeGroup)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#991B1B] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg whitespace-nowrap shrink-0"
                      >
                        <IconTrash className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Group Financial Summary */}
              {(() => {
                const spent = sumAmounts(activeExpenses.map((e) => e.amount));
                const remaining = sumAmounts([activeGroup.budgetLimit, -spent]);
                const utilPct =
                  activeGroup.budgetLimit > 0 ? (spent / activeGroup.budgetLimit) * 100 : 0;
                const isForeignGroup = activeCurrency !== homeCurrency;
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#E5EBE7] bg-[#F7F9F7] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#E5EBE7]">
                    <div className="p-4">
                      <div className="text-xs text-[#68756E]">Group Budget ({activeCurrency})</div>
                      <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#18352D]">
                        {formatCurrency(activeGroup.budgetLimit, activeCurrency)}
                      </div>
                      {isForeignGroup && (
                        <div className="mt-0.5 text-xs font-mono tabular-nums text-[#68756E]">
                          ≈{' '}
                          {formatCurrency(
                            convertCurrency(activeGroup.budgetLimit, activeCurrency, homeCurrency),
                            homeCurrency
                          )}
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="text-xs text-[#68756E]">Total Spent ({activeCurrency})</div>
                      <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#18352D]">
                        {formatCurrency(spent, activeCurrency)}
                      </div>
                      {isForeignGroup && (
                        <div className="mt-0.5 text-xs font-mono tabular-nums text-[#68756E]">
                          ≈{' '}
                          {formatCurrency(
                            convertCurrency(spent, activeCurrency, homeCurrency),
                            homeCurrency
                          )}
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="text-xs text-[#68756E]">
                        Remaining ({utilPct.toFixed(0)}% used)
                      </div>
                      <div
                        className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
                          remaining < 0 ? 'text-[#991B1B]' : 'text-[#137C58]'
                        }`}
                      >
                        {formatCurrency(remaining, activeCurrency)}
                      </div>
                      {isForeignGroup && (
                        <div className="mt-0.5 text-xs font-mono tabular-nums text-[#68756E]">
                          ≈{' '}
                          {formatCurrency(
                            convertCurrency(remaining, activeCurrency, homeCurrency),
                            homeCurrency
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Group Detail Segmented Tabs */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F0F4F1] border border-[#E5EBE7] rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setDetailTab('members')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                    detailTab === 'members'
                      ? 'bg-[#FFFFFF] text-[#18352D] border border-[#E5EBE7]'
                      : 'text-[#68756E] hover:text-[#18352D]'
                  }`}
                >
                  Members ({activeGroup.members.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('expenses')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                    detailTab === 'expenses'
                      ? 'bg-[#FFFFFF] text-[#18352D] border border-[#E5EBE7]'
                      : 'text-[#68756E] hover:text-[#18352D]'
                  }`}
                >
                  Expenses ({activeExpenses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('settlements')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                    detailTab === 'settlements'
                      ? 'bg-[#FFFFFF] text-[#18352D] border border-[#E5EBE7]'
                      : 'text-[#68756E] hover:text-[#18352D]'
                  }`}
                >
                  Pending Transfers ({activeSuggested.length})
                </button>
              </div>

              {detailTab === 'members' && (
                <div className="space-y-4">
                  <div className="overflow-x-auto border border-[#E5EBE7] rounded-lg">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                          <th className="py-2.5 px-4">Member</th>
                          <th className="py-2.5 px-4">Role</th>
                          <th className="py-2.5 px-4 text-right">Paid</th>
                          <th className="py-2.5 px-4 text-right">Fair Share</th>
                          <th className="py-2.5 px-4 text-right">Net Balance</th>
                          {canManageActiveGroup && <th className="py-2.5 px-4 text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EBE7] text-sm">
                        {activeGroup.members.map((member) => {
                          const bal = activeBalances.find((b) => b.memberId === member.id);
                          const net = bal?.netBalance ?? 0;
                          const isOwnerMember =
                            member.uid === activeGroup.ownerId ||
                            member.id === activeGroup.ownerId;
                          return (
                            <tr key={member.id} className="hover:bg-[#F7F9F7]">
                              <td className="py-2.5 px-4">
                                <div className="font-medium text-[#18352D]">{member.name}</div>
                                {member.email && (
                                  <div className="text-xs text-[#68756E]">{member.email}</div>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-xs">
                                {canManageActiveGroup && !isOwnerMember ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleRole(activeGroup, member.id)}
                                    title="Click to switch role"
                                    className="text-[#68756E] hover:text-[#137C58] capitalize underline decoration-dotted underline-offset-4"
                                  >
                                    {member.role}
                                  </button>
                                ) : (
                                  <span className="text-[#68756E] capitalize">
                                    {isOwnerMember ? 'owner' : member.role}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#18352D]">
                                {formatCurrency(bal?.totalPaid ?? 0, activeCurrency)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#68756E]">
                                {formatCurrency(bal?.totalShare ?? 0, activeCurrency)}
                              </td>
                              <td
                                className={`py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold ${
                                  net > 0.01
                                    ? 'text-[#137C58]'
                                    : net < -0.01
                                      ? 'text-[#991B1B]'
                                      : 'text-[#68756E]'
                                }`}
                              >
                                {formatCurrency(net, activeCurrency, { showSign: true })}
                              </td>
                              {canManageActiveGroup && (
                                <td className="py-2.5 px-4 text-right">
                                  {!isOwnerMember && activeGroup.members.length > 1 ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmRemoveMember({
                                          group: activeGroup,
                                          member,
                                          balance: net,
                                        })
                                      }
                                      aria-label={`Remove ${member.name}`}
                                      className="inline-flex items-center gap-1 text-xs text-[#991B1B] hover:underline"
                                    >
                                      <IconUserMinus className="w-3.5 h-3.5" />
                                      Remove
                                    </button>
                                  ) : (
                                    <span className="text-xs text-[#68756E]">Owner</span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {canManageActiveGroup && (
                    <div className="pt-1 space-y-2">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="Add member name"
                          value={inlineMemberName}
                          onChange={(e) => setInlineMemberName(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                        />
                        <input
                          type="email"
                          placeholder="Email (optional)"
                          value={inlineMemberEmail}
                          onChange={(e) => setInlineMemberEmail(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddMemberInline(activeGroup)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18352D] bg-[#F0F4F1] border border-[#E5EBE7] hover:bg-[#E5EBE7] rounded-lg whitespace-nowrap shrink-0"
                        >
                          <IconUserPlus className="w-3.5 h-3.5 text-[#137C58]" />
                          Add Member
                        </button>
                      </div>
                      {inlineError && <p className="text-xs text-[#991B1B]">{inlineError}</p>}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'expenses' && (
                <div className="overflow-x-auto border border-[#E5EBE7] rounded-lg">
                  {activeExpenses.length > 0 ? (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F0F4F1] border-b border-[#E5EBE7] text-xs font-medium text-[#68756E]">
                          <th className="py-2.5 px-4">Date</th>
                          <th className="py-2.5 px-4">Description</th>
                          <th className="py-2.5 px-4">Paid By</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EBE7] text-sm">
                        {activeExpenses.map((exp) => {
                          const hasForeignOrigin =
                            exp.currency &&
                            typeof exp.originalAmount === 'number' &&
                            exp.currency !== activeCurrency;
                          return (
                            <tr key={exp.id} className="hover:bg-[#F7F9F7]">
                              <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#68756E] whitespace-nowrap">
                                {exp.date}
                              </td>
                              <td className="py-2.5 px-4 text-xs font-medium text-[#18352D]">
                                {exp.description}{' '}
                                <span className="font-normal text-[#68756E]">· {exp.category}</span>
                              </td>
                              <td className="py-2.5 px-4 text-xs text-[#68756E] whitespace-nowrap">
                                {exp.paidByName}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                                <div className="font-semibold text-[#18352D]">
                                  {formatCurrency(exp.amount, activeCurrency)}
                                </div>
                                {hasForeignOrigin && exp.currency && exp.originalAmount && (
                                  <div className="text-[11px] text-[#68756E]">
                                    {formatCurrency(exp.originalAmount, exp.currency)} @{' '}
                                    {exp.exchangeRate ?? 1}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <div className="p-8 text-center bg-[#F7F9F7]">
                      <p className="text-sm font-medium text-[#202B26]">No expenses yet</p>
                      <p className="text-xs text-[#68756E] mt-1">
                        Log the first shared expense in {activeGroup.name}.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'settlements' && (
                <div className="space-y-3">
                  {activeSuggested.length > 0 ? (
                    <div className="border border-[#E5EBE7] rounded-lg divide-y divide-[#E5EBE7]">
                      {activeSuggested.map((tx, idx) => (
                        <div
                          key={`${tx.fromMemberId}_${tx.toMemberId}_${idx}`}
                          className="px-4 py-3 flex items-center justify-between text-xs"
                        >
                          <div className="inline-flex items-center gap-2 font-medium text-[#18352D]">
                            <span>{tx.fromMemberName}</span>
                            <IconArrowRight className="w-3.5 h-3.5 text-[#68756E]" />
                            <span>{tx.toMemberName}</span>
                          </div>
                          <span className="font-mono tabular-nums font-semibold text-[#137C58]">
                            {formatCurrency(tx.amount, activeCurrency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 text-center text-xs text-[#68756E] border border-dashed border-[#E5EBE7] rounded-lg bg-[#F7F9F7]">
                      All balances in {activeGroup.name} are settled.
                    </div>
                  )}

                  {onOpenSettlements && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={onOpenSettlements}
                        className="text-xs font-medium text-[#137C58] hover:underline"
                      >
                        Go to Settlements to mark payments →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Group Modal */}
      {isFormModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18352D]/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5EBE7]">
              <h3 className="text-lg font-bold text-[#18352D]">
                {editingGroup ? 'Edit Group Details' : 'Create New Group'}
              </h3>
              <button
                type="button"
                onClick={closeFormModal}
                aria-label="Close group modal"
                className="p-1 text-[#68756E] hover:text-[#18352D] rounded-md"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-start gap-2">
                <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveGroup} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#18352D] mb-1">Group Name</label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.MAX_GROUP_NAME}
                  placeholder="e.g., Tokyo Exchange Trip, Hostel Roommates"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#18352D] mb-1">Description</label>
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.MAX_GROUP_DESC}
                  placeholder="Shared utilities, rail passes, stays, and trip expenses"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#18352D] mb-1">
                    Trip / Base Currency
                  </label>
                  <select
                    value={groupCurrency}
                    onChange={(e) => setGroupCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol}) — {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#18352D] mb-1">
                    Group Budget Limit ({groupCurrency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="100"
                    value={budgetLimit}
                    onChange={(e) => setBudgetLimit(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E5EBE7]">
                <label className="block text-xs font-medium text-[#18352D]">
                  Group Members ({draftMembers.length})
                </label>
                <div className="max-h-36 overflow-y-auto border border-[#E5EBE7] rounded-lg divide-y divide-[#E5EBE7]">
                  {draftMembers.map((m) => (
                    <div key={m.id} className="px-3 py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-medium text-[#18352D]">{m.name}</span>
                        {m.email && <span className="text-[#68756E] ml-2">{m.email}</span>}
                      </div>
                      {m.uid === currentUid || m.role === 'admin' ? (
                        <span className="text-[#137C58] font-medium">Admin</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftMembers((prev) => prev.filter((item) => item.id !== m.id))
                          }
                          className="text-[#991B1B] hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Member name"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDraftMember}
                    className="px-3 py-1.5 text-xs font-medium text-[#18352D] bg-[#F0F4F1] border border-[#E5EBE7] hover:bg-[#E5EBE7] rounded-lg whitespace-nowrap shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5EBE7]">
                <button
                  type="button"
                  onClick={closeFormModal}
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
                  {saving ? 'Saving...' : editingGroup ? 'Save Group' : 'Create Group'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Group */}
      <ConfirmDialog
        open={Boolean(confirmDeleteGroup)}
        title={`Delete "${confirmDeleteGroup?.name}"?`}
        description="This permanently deletes the group and its recorded expenses and settlement history. Make sure all balances are settled first."
        confirmLabel="Delete Group"
        variant="danger"
        loading={busyAction}
        onCancel={() => setConfirmDeleteGroup(null)}
        onConfirm={async () => {
          if (!confirmDeleteGroup) return;
          setBusyAction(true);
          setActionError('');
          try {
            await deleteGroup(confirmDeleteGroup.id);
            setConfirmDeleteGroup(null);
          } catch (err) {
            setActionError(formatUserError(err, 'Unable to delete group.'));
            setConfirmDeleteGroup(null);
          } finally {
            setBusyAction(false);
          }
        }}
      />

      {/* Confirm Remove Member */}
      <ConfirmDialog
        open={Boolean(confirmRemoveMember)}
        title={`Remove ${confirmRemoveMember?.member.name}?`}
        description={
          confirmRemoveMember && Math.abs(confirmRemoveMember.balance) > 0.01
            ? `${confirmRemoveMember.member.name} currently has an unsettled balance of ${formatCurrency(confirmRemoveMember.balance, confirmRemoveMember.group.currency ?? homeCurrency, { showSign: true })}. Removing them excludes them from future expenses while keeping historical records.`
            : 'Removing this member excludes them from future expenses in this group while keeping historical expense records intact.'
        }
        confirmLabel="Remove Member"
        variant="danger"
        loading={busyAction}
        onCancel={() => setConfirmRemoveMember(null)}
        onConfirm={async () => {
          if (!confirmRemoveMember) return;
          setBusyAction(true);
          setActionError('');
          try {
            const { group, member } = confirmRemoveMember;
            await updateGroup(group.id, {
              members: group.members.filter((m) => m.id !== member.id),
            });
            setConfirmRemoveMember(null);
          } catch (err) {
            setActionError(formatUserError(err, 'Unable to remove member.'));
            setConfirmRemoveMember(null);
          } finally {
            setBusyAction(false);
          }
        }}
      />
    </div>
  );
}

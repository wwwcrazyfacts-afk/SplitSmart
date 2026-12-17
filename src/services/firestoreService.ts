import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { updateProfile, type User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  type CurrencyCode,
  type Expense,
  type Group,
  type Settlement,
  type UserProfile,
} from '../types/splitsmart';
import { isSupportedCurrency } from '../utils/currency';

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.MAX_ID_LENGTH);
  return cleaned || `id_${Date.now()}`;
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

function sanitizeMembers(members: Group['members']): Group['members'] {
  return members.slice(0, BLUEPRINT_LIMITS.MAX_GROUP_MEMBERS).map((m) => {
    const clean: Group['members'][number] = {
      id: m.id,
      name: m.name.trim().slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
      role: m.role === 'admin' ? 'admin' : 'member',
    };
    const email = m.email?.trim().slice(0, BLUEPRINT_LIMITS.MAX_EMAIL);
    if (email) {
      clean.email = email;
    }
    const uid = m.uid?.trim();
    if (uid) {
      clean.uid = uid;
    }
    return clean;
  });
}

function sanitizeSplits(splits: Expense['splits']): Expense['splits'] {
  return splits.slice(0, BLUEPRINT_LIMITS.MAX_GROUP_MEMBERS).map((s) => {
    const clean: Expense['splits'][number] = {
      memberId: s.memberId,
      memberName: s.memberName.trim().slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
      amount: Number(s.amount),
    };
    if (typeof s.percentage === 'number' && Number.isFinite(s.percentage)) {
      clean.percentage = s.percentage;
    }
    return clean;
  });
}

function sanitizeCategoryLimits(
  limits?: UserProfile['categoryLimits']
): Record<string, number> | undefined {
  if (!limits) return undefined;
  const clean: Record<string, number> = {};
  for (const [key, val] of Object.entries(limits)) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      clean[key] = Math.max(0, Math.min(BLUEPRINT_LIMITS.MAX_BUDGET, val));
    }
  }
  return clean;
}

const inFlightProfileEnsures = new Map<string, Promise<UserProfile | null>>();

export async function ensureUserProfile(user: User): Promise<UserProfile | null> {
  const existingPromise = inFlightProfileEnsures.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async (): Promise<UserProfile | null> => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);

    let snap;
    try {
      snap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    if (!user.emailVerified) {
      return null;
    }

    const displayName = (
      user.displayName?.trim() ||
      user.email?.split('@')[0]?.trim() ||
      'Student'
    ).slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME);
    const email = (user.email?.trim() || 'student@university.edu').slice(
      0,
      BLUEPRINT_LIMITS.MAX_EMAIL
    );

    const newProfile: UserProfile = {
      uid: user.uid,
      displayName,
      email,
      photoURL: (user.photoURL || '').slice(0, 500),
      university: '',
      currency: 'INR',
      monthlyPersonalBudget: 15000,
      categoryLimits: {
        Food: 6000,
        Transportation: 3000,
        Accommodation: 8000,
        Shopping: 2500,
        Entertainment: 2000,
        Education: 4000,
        Other: 1500,
      },
      notifications: {
        expenseAdded: true,
        settlementReminder: true,
        budgetAlert: true,
      },
      demoSeeded: false,
    };

    try {
      await setDoc(ref, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return newProfile;
    } catch (error) {
      // Handle cross-tab race if another session created the profile milliseconds earlier
      try {
        const retrySnap = await getDoc(ref);
        if (retrySnap.exists()) {
          return retrySnap.data() as UserProfile;
        }
      } catch {
        // Fall through to structured CREATE error below
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  })().finally(() => {
    inFlightProfileEnsures.delete(user.uid);
  });

  inFlightProfileEnsures.set(user.uid, task);
  return task;
}

export async function updateUserProfileDoc(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'university'
      | 'currency'
      | 'monthlyPersonalBudget'
      | 'categoryLimits'
      | 'notifications'
      | 'photoURL'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const sanitized: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      sanitized.displayName = updates.displayName.trim().slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME);
      if (auth.currentUser && auth.currentUser.uid === uid) {
        await updateProfile(auth.currentUser, { displayName: String(sanitized.displayName) });
      }
    }
    if (updates.university !== undefined) {
      sanitized.university = updates.university.trim().slice(0, BLUEPRINT_LIMITS.MAX_UNIVERSITY);
    }
    if (updates.currency !== undefined) {
      sanitized.currency = updates.currency;
    }
    if (updates.monthlyPersonalBudget !== undefined) {
      sanitized.monthlyPersonalBudget = Math.max(
        0,
        Math.min(BLUEPRINT_LIMITS.MAX_BUDGET, Number(updates.monthlyPersonalBudget) || 0)
      );
    }
    if (updates.categoryLimits !== undefined) {
      sanitized.categoryLimits = sanitizeCategoryLimits(updates.categoryLimits);
    }
    if (updates.notifications !== undefined) {
      sanitized.notifications = updates.notifications;
    }
    if (updates.photoURL !== undefined) {
      sanitized.photoURL = updates.photoURL.slice(0, 500);
    }

    await updateDoc(ref, sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserGroups(
  uid: string,
  onData: (groups: Group[], pendingWriteIds: Set<string>) => void
): Unsubscribe {
  const path = 'groups';
  const q = query(
    collection(db, 'groups'),
    where('memberUids', 'array-contains', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const groups: Group[] = [];
      const pendingWriteIds = new Set<string>();
      for (const d of snapshot.docs) {
        groups.push(d.data() as Group);
        if (d.metadata.hasPendingWrites) {
          pendingWriteIds.add(d.id);
        }
      }
      onData(groups, pendingWriteIds);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeGroupExpenses(
  groupId: string,
  onData: (expenses: Expense[]) => void
): Unsubscribe {
  const path = `groups/${groupId}/expenses`;
  const q = query(collection(db, 'groups', groupId, 'expenses'), orderBy('date', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as Expense));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeGroupSettlements(
  groupId: string,
  onData: (settlements: Settlement[]) => void
): Unsubscribe {
  const path = `groups/${groupId}/settlements`;
  const q = query(
    collection(db, 'groups', groupId, 'settlements'),
    orderBy('settledAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as Settlement));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createGroupDoc(
  group: Omit<Group, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const id = sanitizeId(group.id);
  const path = `groups/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      name: group.name.trim().slice(0, BLUEPRINT_LIMITS.MAX_GROUP_NAME),
      description: group.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_GROUP_DESC),
      ownerId: group.ownerId,
      memberUids: group.memberUids.slice(0, BLUEPRINT_LIMITS.MAX_GROUP_MEMBERS),
      members: sanitizeMembers(group.members),
      budgetLimit: Math.max(0, Math.min(BLUEPRINT_LIMITS.MAX_BUDGET, Number(group.budgetLimit) || 0)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (group.currency && isSupportedCurrency(group.currency)) {
      payload.currency = group.currency;
    }
    if (group.categoryLimits !== undefined) {
      payload.categoryLimits = sanitizeCategoryLimits(group.categoryLimits);
    }
    await setDoc(doc(db, 'groups', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGroupDoc(
  groupId: string,
  updates: Partial<
    Pick<Group, 'name' | 'description' | 'currency' | 'budgetLimit' | 'categoryLimits' | 'members' | 'memberUids'>
  >
): Promise<void> {
  const path = `groups/${groupId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) {
      payload.name = updates.name.trim().slice(0, BLUEPRINT_LIMITS.MAX_GROUP_NAME);
    }
    if (updates.description !== undefined) {
      payload.description = updates.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_GROUP_DESC);
    }
    if (updates.currency !== undefined && isSupportedCurrency(updates.currency)) {
      payload.currency = updates.currency;
    }
    if (updates.budgetLimit !== undefined) {
      payload.budgetLimit = Math.max(
        0,
        Math.min(BLUEPRINT_LIMITS.MAX_BUDGET, Number(updates.budgetLimit) || 0)
      );
    }
    if (updates.categoryLimits !== undefined) {
      payload.categoryLimits = sanitizeCategoryLimits(updates.categoryLimits);
    }
    if (updates.members !== undefined) {
      payload.members = sanitizeMembers(updates.members);
    }
    if (updates.memberUids !== undefined) {
      payload.memberUids = updates.memberUids.slice(0, BLUEPRINT_LIMITS.MAX_GROUP_MEMBERS);
    }
    await updateDoc(doc(db, 'groups', groupId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGroupDoc(groupId: string): Promise<void> {
  const path = `groups/${groupId}`;
  try {
    const expSnap = await getDocs(query(collection(db, 'groups', groupId, 'expenses'), limit(250)));
    const stlSnap = await getDocs(query(collection(db, 'groups', groupId, 'settlements'), limit(250)));
    if (!expSnap.empty || !stlSnap.empty) {
      const batch = writeBatch(db);
      expSnap.docs.forEach((d) => batch.delete(d.ref));
      stlSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'groups', groupId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createExpenseDoc(
  expense: Omit<Expense, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const id = sanitizeId(expense.id);
  const path = `groups/${expense.groupId}/expenses/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      groupId: expense.groupId,
      description: expense.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_EXPENSE_DESC),
      amount: Math.min(BLUEPRINT_LIMITS.MAX_AMOUNT, Number(expense.amount)),
      category: expense.category,
      date: expense.date,
      paidById: expense.paidById,
      paidByName: expense.paidByName.slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
      splitType: expense.splitType,
      splits: sanitizeSplits(expense.splits),
      createdBy: expense.createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (expense.currency && isSupportedCurrency(expense.currency)) {
      payload.currency = expense.currency;
    }
    if (
      typeof expense.originalAmount === 'number' &&
      Number.isFinite(expense.originalAmount) &&
      expense.originalAmount > 0
    ) {
      payload.originalAmount = Math.min(BLUEPRINT_LIMITS.MAX_AMOUNT, Number(expense.originalAmount));
    }
    if (
      typeof expense.exchangeRate === 'number' &&
      Number.isFinite(expense.exchangeRate) &&
      expense.exchangeRate > 0
    ) {
      payload.exchangeRate = Math.min(
        BLUEPRINT_LIMITS.MAX_EXCHANGE_RATE,
        Number(expense.exchangeRate)
      );
    }
    if (expense.receiptName?.trim()) {
      payload.receiptName = expense.receiptName.trim().slice(0, BLUEPRINT_LIMITS.MAX_RECEIPT_NAME);
    }
    if (typeof expense.receiptSize === 'number' && Number.isFinite(expense.receiptSize)) {
      payload.receiptSize = expense.receiptSize;
    }
    if (expense.notes?.trim()) {
      payload.notes = expense.notes.trim().slice(0, BLUEPRINT_LIMITS.MAX_EXPENSE_NOTES);
    }
    await setDoc(doc(db, 'groups', expense.groupId, 'expenses', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpenseDoc(
  groupId: string,
  expenseId: string,
  updates: Partial<{
    description: string;
    amount: number;
    currency: CurrencyCode | null;
    originalAmount: number | null;
    exchangeRate: number | null;
    category: Expense['category'];
    date: string;
    paidById: string;
    paidByName: string;
    splitType: Expense['splitType'];
    splits: Expense['splits'];
    receiptName: string | null;
    receiptSize: number | null;
    notes: string | null;
  }>
): Promise<void> {
  const path = `groups/${groupId}/expenses/${expenseId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.description !== undefined) {
      payload.description = updates.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_EXPENSE_DESC);
    }
    if (updates.amount !== undefined) {
      payload.amount = Math.min(BLUEPRINT_LIMITS.MAX_AMOUNT, Number(updates.amount));
    }
    if ('currency' in updates) {
      payload.currency =
        updates.currency && isSupportedCurrency(updates.currency) ? updates.currency : deleteField();
    }
    if ('originalAmount' in updates) {
      payload.originalAmount =
        typeof updates.originalAmount === 'number' &&
        Number.isFinite(updates.originalAmount) &&
        updates.originalAmount > 0
          ? Math.min(BLUEPRINT_LIMITS.MAX_AMOUNT, Number(updates.originalAmount))
          : deleteField();
    }
    if ('exchangeRate' in updates) {
      payload.exchangeRate =
        typeof updates.exchangeRate === 'number' &&
        Number.isFinite(updates.exchangeRate) &&
        updates.exchangeRate > 0
          ? Math.min(BLUEPRINT_LIMITS.MAX_EXCHANGE_RATE, Number(updates.exchangeRate))
          : deleteField();
    }
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.date !== undefined) payload.date = updates.date;
    if (updates.paidById !== undefined) payload.paidById = updates.paidById;
    if (updates.paidByName !== undefined) {
      payload.paidByName = updates.paidByName.slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME);
    }
    if (updates.splitType !== undefined) payload.splitType = updates.splitType;
    if (updates.splits !== undefined) {
      payload.splits = sanitizeSplits(updates.splits);
    }
    if ('receiptName' in updates) {
      payload.receiptName = updates.receiptName
        ? updates.receiptName.slice(0, BLUEPRINT_LIMITS.MAX_RECEIPT_NAME)
        : deleteField();
    }
    if ('receiptSize' in updates) {
      payload.receiptSize =
        typeof updates.receiptSize === 'number' ? updates.receiptSize : deleteField();
    }
    if ('notes' in updates) {
      payload.notes = updates.notes?.trim()
        ? updates.notes.trim().slice(0, BLUEPRINT_LIMITS.MAX_EXPENSE_NOTES)
        : deleteField();
    }
    await updateDoc(doc(db, 'groups', groupId, 'expenses', expenseId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExpenseDoc(groupId: string, expenseId: string): Promise<void> {
  const path = `groups/${groupId}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSettlementDoc(
  settlement: Omit<Settlement, 'createdAt'>
): Promise<void> {
  const id = sanitizeId(settlement.id);
  const path = `groups/${settlement.groupId}/settlements/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      groupId: settlement.groupId,
      fromMemberId: settlement.fromMemberId,
      fromMemberName: settlement.fromMemberName.slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
      toMemberId: settlement.toMemberId,
      toMemberName: settlement.toMemberName.slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
      amount: Math.min(BLUEPRINT_LIMITS.MAX_AMOUNT, Number(settlement.amount)),
      settledAt: settlement.settledAt,
      confirmedBy: settlement.confirmedBy,
      status: 'completed',
      createdAt: serverTimestamp(),
    };
    if (settlement.currency && isSupportedCurrency(settlement.currency)) {
      payload.currency = settlement.currency;
    }
    if (settlement.note?.trim()) {
      payload.note = settlement.note.trim().slice(0, BLUEPRINT_LIMITS.MAX_SETTLEMENT_NOTE);
    }
    await setDoc(doc(db, 'groups', settlement.groupId, 'settlements', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

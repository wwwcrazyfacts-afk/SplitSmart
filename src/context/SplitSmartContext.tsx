import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
import {
  createExpenseDoc,
  createGroupDoc,
  createSettlementDoc,
  deleteExpenseDoc,
  deleteGroupDoc,
  ensureUserProfile,
  generateSafeId,
  subscribeGroupExpenses,
  subscribeGroupSettlements,
  subscribeUserGroups,
  updateExpenseDoc,
  updateGroupDoc,
  updateUserProfileDoc,
} from '../services/firestoreService';
import {
  convertCurrencyAmount,
  fetchExchangeRates,
  getDefaultExchangeRateSnapshot,
  lookupExchangeRate,
  readCachedExchangeRates,
  type ExchangeRateSnapshot,
} from '../services/exchangeRateService';
import type {
  CurrencyCode,
  Expense,
  Group,
  Settlement,
  UserProfile,
} from '../types/splitsmart';

interface SplitSmartContextValue {
  authReady: boolean;
  user: User | null;
  loadingData: boolean;
  profile: UserProfile | null;
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
  fxSnapshot: ExchangeRateSnapshot;
  fxRefreshing: boolean;
  refreshFxRates: () => Promise<ExchangeRateSnapshot>;
  getExchangeRate: (from: CurrencyCode, to: CurrencyCode) => number;
  convertCurrency: (amount: number, from: CurrencyCode, to: CurrencyCode) => number;
  receiptPreviews: Record<string, string>;
  attachReceiptPreview: (expenseId: string, url: string) => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
  createGroup: (input: Omit<Group, 'id' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateGroup: (
    groupId: string,
    updates: Partial<
      Pick<Group, 'name' | 'description' | 'currency' | 'budgetLimit' | 'categoryLimits' | 'members' | 'memberUids'>
    >
  ) => Promise<void>;
  deleteGroup: (groupId: string) => Promise<void>;
  addExpense: (input: Omit<Expense, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  editExpense: (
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
  ) => Promise<void>;
  removeExpense: (groupId: string, expenseId: string) => Promise<void>;
  recordSettlement: (input: Omit<Settlement, 'id' | 'confirmedBy' | 'status' | 'createdAt'>) => Promise<void>;
  updateProfileSettings: (updates: Partial<UserProfile>) => Promise<void>;
}

const SplitSmartContext = createContext<SplitSmartContextValue | null>(null);

export function SplitSmartProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [expensesByGroup, setExpensesByGroup] = useState<Record<string, Expense[]>>({});
  const [settlementsByGroup, setSettlementsByGroup] = useState<Record<string, Settlement[]>>({});
  const [receiptPreviews, setReceiptPreviews] = useState<Record<string, string>>({});
  const [confirmedGroupIdsKey, setConfirmedGroupIdsKey] = useState('');
  const [fxSnapshot, setFxSnapshot] = useState<ExchangeRateSnapshot>(
    () => readCachedExchangeRates() ?? getDefaultExchangeRateSnapshot()
  );
  const [fxRefreshing, setFxRefreshing] = useState(false);
  const [verifiedTick, setVerifiedTick] = useState(0);

  const confirmedGroupIdsRef = useRef<Set<string>>(new Set());
  const inFlightCreateIdsRef = useRef<Set<string>>(new Set());
  const deletingGroupIdsRef = useRef<Set<string>>(new Set());
  const subcollectionUnsubsRef = useRef<
    Record<string, { expenses: Unsubscribe; settlements: Unsubscribe }>
  >({});
  const topLevelUnsubsRef = useRef<{ profile?: Unsubscribe; groups?: Unsubscribe }>({});

  useEffect(() => {
    let active = true;
    fetchExchangeRates(false)
      .then((snapshot) => {
        if (active) setFxSnapshot(snapshot);
      })
      .catch(() => {
        // Fallback snapshot already active
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          if (firebaseUser.emailVerified) {
            await ensureUserProfile(firebaseUser);
          }
        } catch (err) {
          console.error('Failed to ensure profile:', err);
        }
      } else {
        setProfile(null);
        setGroups([]);
        setExpensesByGroup({});
        setSettlementsByGroup({});
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified || verifiedTick > 0 && auth.currentUser?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified || auth.currentUser?.uid !== uid) {
      for (const subs of Object.values(subcollectionUnsubsRef.current)) {
        subs.expenses();
        subs.settlements();
      }
      subcollectionUnsubsRef.current = {};
      confirmedGroupIdsRef.current.clear();
      setConfirmedGroupIdsKey('');
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    const profilePath = `users/${uid}`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, profilePath);
      }
    );

    const unsubGroups = subscribeUserGroups(uid, (fetchedGroups, pendingWriteIds) => {
      setGroups(fetchedGroups);

      const activeIds = new Set(fetchedGroups.map((g) => g.id));
      for (const id of Array.from(confirmedGroupIdsRef.current)) {
        if (!activeIds.has(id)) {
          confirmedGroupIdsRef.current.delete(id);
        }
      }
      for (const grp of fetchedGroups) {
        if (
          !pendingWriteIds.has(grp.id) &&
          !inFlightCreateIdsRef.current.has(grp.id) &&
          !deletingGroupIdsRef.current.has(grp.id)
        ) {
          confirmedGroupIdsRef.current.add(grp.id);
        }
      }
      setConfirmedGroupIdsKey(Array.from(confirmedGroupIdsRef.current).sort().join(','));
      setLoadingData(false);
    });

    topLevelUnsubsRef.current = { profile: unsubProfile, groups: unsubGroups };

    return () => {
      unsubProfile();
      unsubGroups();
      topLevelUnsubsRef.current = {};
    };
  }, [authReady, uid, emailVerified]);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      return;
    }

    const targetIds = new Set(confirmedGroupIdsKey ? confirmedGroupIdsKey.split(',') : []);

    for (const existingId of Object.keys(subcollectionUnsubsRef.current)) {
      if (!targetIds.has(existingId)) {
        subcollectionUnsubsRef.current[existingId].expenses();
        subcollectionUnsubsRef.current[existingId].settlements();
        delete subcollectionUnsubsRef.current[existingId];
        setExpensesByGroup((prev) => {
          if (!(existingId in prev)) return prev;
          const next = { ...prev };
          delete next[existingId];
          return next;
        });
        setSettlementsByGroup((prev) => {
          if (!(existingId in prev)) return prev;
          const next = { ...prev };
          delete next[existingId];
          return next;
        });
      }
    }

    for (const grpId of targetIds) {
      if (!grpId || subcollectionUnsubsRef.current[grpId]) continue;
      subcollectionUnsubsRef.current[grpId] = {
        expenses: subscribeGroupExpenses(grpId, (list) => {
          setExpensesByGroup((prev) => ({ ...prev, [grpId]: list }));
        }),
        settlements: subscribeGroupSettlements(grpId, (list) => {
          setSettlementsByGroup((prev) => ({ ...prev, [grpId]: list }));
        }),
      };
    }
  }, [authReady, uid, emailVerified, confirmedGroupIdsKey]);

  useEffect(() => {
    return () => {
      for (const subs of Object.values(subcollectionUnsubsRef.current)) {
        subs.expenses();
        subs.settlements();
      }
      subcollectionUnsubsRef.current = {};
    };
  }, []);

  const attachReceiptPreview = (expenseId: string, url: string) => {
    setReceiptPreviews((prev) => ({ ...prev, [expenseId]: url }));
  };

  const loginWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred.user.emailVerified) {
      await ensureUserProfile(cred.user);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (cred.user.emailVerified) {
      await ensureUserProfile(cred.user);
    }
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    await sendEmailVerification(cred.user);
  };

  const sendResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshVerification = async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setUser(refreshed);
    if (refreshed.emailVerified) {
      setVerifiedTick((t) => t + 1);
      await ensureUserProfile(refreshed);
      return true;
    }
    return false;
  };

  const logout = async () => {
    for (const subs of Object.values(subcollectionUnsubsRef.current)) {
      subs.expenses();
      subs.settlements();
    }
    subcollectionUnsubsRef.current = {};
    topLevelUnsubsRef.current.profile?.();
    topLevelUnsubsRef.current.groups?.();
    topLevelUnsubsRef.current = {};
    confirmedGroupIdsRef.current.clear();
    setConfirmedGroupIdsKey('');
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const createGroup = async (
    input: Omit<Group, 'id' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>
  ): Promise<string> => {
    if (!user) throw new Error('Authentication required');
    const id = generateSafeId('grp');
    inFlightCreateIdsRef.current.add(id);
    try {
      await createGroupDoc({
        ...input,
        id,
        ownerId: user.uid,
        memberUids: [user.uid],
      });
      confirmedGroupIdsRef.current.add(id);
      setConfirmedGroupIdsKey(Array.from(confirmedGroupIdsRef.current).sort().join(','));
      return id;
    } finally {
      inFlightCreateIdsRef.current.delete(id);
    }
  };

  const updateGroup = async (
    groupId: string,
    updates: Partial<
      Pick<Group, 'name' | 'description' | 'currency' | 'budgetLimit' | 'categoryLimits' | 'members' | 'memberUids'>
    >
  ) => {
    await updateGroupDoc(groupId, updates);
  };

  const deleteGroup = async (groupId: string) => {
    deletingGroupIdsRef.current.add(groupId);
    confirmedGroupIdsRef.current.delete(groupId);
    setConfirmedGroupIdsKey(Array.from(confirmedGroupIdsRef.current).sort().join(','));
    const subs = subcollectionUnsubsRef.current[groupId];
    if (subs) {
      subs.expenses();
      subs.settlements();
      delete subcollectionUnsubsRef.current[groupId];
    }
    setExpensesByGroup((prev) => {
      if (!(groupId in prev)) return prev;
      const next = { ...prev };
      delete next[groupId];
      return next;
    });
    setSettlementsByGroup((prev) => {
      if (!(groupId in prev)) return prev;
      const next = { ...prev };
      delete next[groupId];
      return next;
    });
    try {
      await deleteGroupDoc(groupId);
    } finally {
      deletingGroupIdsRef.current.delete(groupId);
    }
  };

  const addExpense = async (
    input: Omit<Expense, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ): Promise<string> => {
    if (!user) throw new Error('Authentication required');
    const id = generateSafeId('exp');
    await createExpenseDoc({
      ...input,
      id,
      createdBy: user.uid,
    });
    return id;
  };

  const editExpense = async (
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
  ) => {
    await updateExpenseDoc(groupId, expenseId, updates);
  };

  const removeExpense = async (groupId: string, expenseId: string) => {
    await deleteExpenseDoc(groupId, expenseId);
  };

  const recordSettlement = async (
    input: Omit<Settlement, 'id' | 'confirmedBy' | 'status' | 'createdAt'>
  ) => {
    if (!user) throw new Error('Authentication required');
    const id = generateSafeId('stl');
    await createSettlementDoc({
      ...input,
      id,
      confirmedBy: user.uid,
      status: 'completed',
    });
  };

  const updateProfileSettings = async (updates: Partial<UserProfile>) => {
    if (!user) throw new Error('Authentication required');
    await updateUserProfileDoc(user.uid, updates);
  };

  const expenses = useMemo(
    () => Object.values(expensesByGroup).flat().sort((a, b) => b.date.localeCompare(a.date)),
    [expensesByGroup]
  );

  const settlements = useMemo(
    () =>
      Object.values(settlementsByGroup)
        .flat()
        .sort((a, b) => b.settledAt.localeCompare(a.settledAt)),
    [settlementsByGroup]
  );

  const refreshFxRates = async () => {
    setFxRefreshing(true);
    try {
      const next = await fetchExchangeRates(true);
      setFxSnapshot(next);
      return next;
    } finally {
      setFxRefreshing(false);
    }
  };

  const getExchangeRate = useMemo(
    () => (from: CurrencyCode, to: CurrencyCode) => lookupExchangeRate(from, to, fxSnapshot),
    [fxSnapshot]
  );

  const convertCurrency = useMemo(
    () => (amount: number, from: CurrencyCode, to: CurrencyCode) =>
      convertCurrencyAmount(amount, from, to, fxSnapshot),
    [fxSnapshot]
  );

  return (
    <SplitSmartContext.Provider
      value={{
        authReady,
        user,
        loadingData,
        profile,
        groups,
        expenses,
        settlements,
        fxSnapshot,
        fxRefreshing,
        refreshFxRates,
        getExchangeRate,
        convertCurrency,
        receiptPreviews,
        attachReceiptPreview,
        loginWithGoogle,
        loginWithEmail,
        signUpWithEmail,
        sendResetPassword,
        resendVerification,
        refreshVerification,
        logout,
        createGroup,
        updateGroup,
        deleteGroup,
        addExpense,
        editExpense,
        removeExpense,
        recordSettlement,
        updateProfileSettings,
      }}
    >
      {children}
    </SplitSmartContext.Provider>
  );
}

export function useSplitSmart(): SplitSmartContextValue {
  const ctx = useContext(SplitSmartContext);
  if (!ctx) {
    throw new Error('useSplitSmart must be used inside SplitSmartProvider');
  }
  return ctx;
}

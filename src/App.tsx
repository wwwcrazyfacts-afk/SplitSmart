import { useState } from 'react';
import { SplitSmartProvider, useSplitSmart } from './context/SplitSmartContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthPages, type AuthMode } from './components/AuthPages';
import { AppShell } from './components/AppShell';
import { DashboardView, type NavTab } from './components/DashboardView';
import { GroupsView } from './components/GroupsView';
import { ExpensesView } from './components/ExpensesView';
import { SettlementsView } from './components/SettlementsView';
import { BudgetsView } from './components/BudgetsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { ExpenseModal } from './components/ExpenseModal';
import { AppBootSkeleton } from './components/SkeletonLoaders';
import type { Expense } from './types/splitsmart';

function SplitSmartRouter() {
  const { authReady, user, profile, groups } = useSplitSmart();

  const [unauthView, setUnauthView] = useState<'landing' | 'auth'>('landing');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseDefaultGroupId, setExpenseDefaultGroupId] = useState<string | undefined>(undefined);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [createGroupTrigger, setCreateGroupTrigger] = useState(false);

  if (!authReady) {
    return <AppBootSkeleton />;
  }

  const isAuthenticatedAndVerified = Boolean(user && user.emailVerified);

  if (user && !user.emailVerified) {
    return (
      <AuthPages
        mode={authMode}
        onChangeMode={setAuthMode}
        onBackToLanding={() => setUnauthView('landing')}
      />
    );
  }

  if (!isAuthenticatedAndVerified) {
    if (unauthView === 'auth') {
      return (
        <AuthPages
          mode={authMode}
          onChangeMode={setAuthMode}
          onBackToLanding={() => setUnauthView('landing')}
        />
      );
    }

    return (
      <LandingPage
        onGetStarted={() => {
          setAuthMode('signup');
          setUnauthView('auth');
        }}
        onSignIn={() => {
          setAuthMode('login');
          setUnauthView('auth');
        }}
      />
    );
  }

  const openAddExpense = (groupId?: string) => {
    setEditingExpense(null);
    setExpenseDefaultGroupId(groupId);
    setExpenseModalOpen(true);
  };

  const openEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseDefaultGroupId(expense.groupId);
    setExpenseModalOpen(true);
  };

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onOpenAddExpense={() => openAddExpense()}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          onNavigate={setActiveTab}
          onOpenAddExpense={() => openAddExpense()}
          onOpenCreateGroup={() => {
            setActiveTab('groups');
            setCreateGroupTrigger(true);
          }}
        />
      )}

      {activeTab === 'groups' && (
        <GroupsView
          externalCreateOpen={createGroupTrigger}
          onCloseExternalCreate={() => setCreateGroupTrigger(false)}
          onAddExpenseForGroup={(groupId) => openAddExpense(groupId)}
          onOpenSettlements={() => setActiveTab('settlements')}
        />
      )}

      {activeTab === 'expenses' && (
        <ExpensesView
          onAddExpense={() => openAddExpense()}
          onEditExpense={(expense) => openEditExpense(expense)}
        />
      )}

      {activeTab === 'settlements' && <SettlementsView />}

      {activeTab === 'budgets' && <BudgetsView />}

      {activeTab === 'reports' && <ReportsView />}

      {activeTab === 'settings' && <SettingsView />}

      <ExpenseModal
        open={expenseModalOpen}
        groups={groups}
        defaultGroupId={expenseDefaultGroupId}
        editingExpense={editingExpense}
        currency={profile?.currency ?? 'INR'}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SplitSmartProvider>
        <SplitSmartRouter />
      </SplitSmartProvider>
    </ErrorBoundary>
  );
}

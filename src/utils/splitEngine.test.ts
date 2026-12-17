import { EXPENSE_CATEGORIES, type Expense, type GroupMember, type Settlement } from '../types/splitsmart';
import {
  convertCurrencyAmount,
  getDefaultExchangeRateSnapshot,
  lookupExchangeRate,
} from '../services/exchangeRateService';
import {
  convertWithExchangeRate,
  fromMinorUnits,
  getCrossRate,
  sumAmounts,
  toMinorUnits,
} from './currency';
import {
  calculateCustomSplits,
  calculateEqualSplits,
  calculateMinimumTransactions,
  calculatePercentageSplits,
  computeGroupBalances,
  getBudgetHealthStatus,
  reconcileGroupLedger,
} from './splitEngine';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`${message} | expected=${String(expected)}, actual=${String(actual)}`);
  }
}

function makeMembers(count: number): GroupMember[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `m_${idx + 1}`,
    name: `Student ${idx + 1}`,
    role: idx === 0 ? ('admin' as const) : ('member' as const),
  }));
}

function runTest(name: string, fn: () => void, stats: { passed: number; failed: number }) {
  try {
    fn();
    stats.passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    stats.failed += 1;
    console.error(`FAIL  ${name}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

const stats = { passed: 0, failed: 0 };

// 1. Currency minor-unit conversion tests
runTest('toMinorUnits handles IEEE-754 half-cent edge cases cleanly', () => {
  assertEqual(toMinorUnits(1.005), 101, '1.005 should round to 101 paise');
  assertEqual(toMinorUnits(19.995), 2000, '19.995 should round to 2000 paise');
  assertEqual(toMinorUnits(-1.005), -101, '-1.005 should round symmetrically to -101');
  assertEqual(toMinorUnits(0), 0, '0 should remain 0');
  assertEqual(sumAmounts([0.1, 0.2, 0.3]), 0.6, 'sumAmounts avoids 0.6000000000000001');
}, stats);

// 2. Equal split tests across varying member counts & odd remainders
runTest('calculateEqualSplits divides evenly for 4 members (1200 / 4)', () => {
  const members = makeMembers(4);
  const res = calculateEqualSplits(1200, members);
  assert(res.valid, 'Equal split should be valid');
  assertEqual(res.splits.length, 4, 'Should generate 4 shares');
  for (const s of res.splits) assertEqual(s.amount, 300, 'Each member owes 300');
  assertEqual(sumAmounts(res.splits.map((s) => s.amount)), 1200, 'Exact total preserved');
}, stats);

runTest('calculateEqualSplits adjusts paise remainder for 3, 5, and 7 members', () => {
  const res3 = calculateEqualSplits(100, makeMembers(3));
  assert(res3.valid, '100 / 3 valid');
  assertEqual(res3.splits[0].amount, 33.34, 'First member absorbs +0.01 rounding');
  assertEqual(res3.splits[1].amount, 33.33, 'Second member pays 33.33');
  assertEqual(res3.splits[2].amount, 33.33, 'Third member pays 33.33');
  assertEqual(sumAmounts(res3.splits.map((s) => s.amount)), 100, 'Sum equals 100.00');

  const res5 = calculateEqualSplits(100.03, makeMembers(5));
  assert(res5.valid, '100.03 / 5 valid');
  assertEqual(sumAmounts(res5.splits.map((s) => s.amount)), 100.03, 'Sum equals 100.03');

  const res7 = calculateEqualSplits(999.99, makeMembers(7));
  assert(res7.valid, '999.99 / 7 valid');
  assertEqual(sumAmounts(res7.splits.map((s) => s.amount)), 999.99, 'Sum equals 999.99');

  const micro = calculateEqualSplits(0.05, makeMembers(4));
  assert(micro.valid, '0.05 / 4 valid');
  assertEqual(micro.splits[0].amount, 0.02, 'First share gets remainder');
  assertEqual(sumAmounts(micro.splits.map((s) => s.amount)), 0.05, 'Micro sum equals 0.05');
}, stats);

runTest('calculateEqualSplits rejects invalid totals, empty groups, and duplicates', () => {
  const members = makeMembers(2);
  assert(!calculateEqualSplits(0, members).valid, 'Zero amount rejected');
  assert(!calculateEqualSplits(-50, members).valid, 'Negative amount rejected');
  assert(!calculateEqualSplits(100, []).valid, 'Empty participant list rejected');
  assert(!calculateEqualSplits(100, [members[0], members[0]]).valid, 'Duplicate member rejected');
}, stats);

// 3. Custom split tests
runTest('calculateCustomSplits validates exact totals and rejects mismatches', () => {
  const members = makeMembers(4);
  const ok = calculateCustomSplits(1950.5, [
    { memberId: members[0].id, memberName: members[0].name, amount: 750.25 },
    { memberId: members[1].id, memberName: members[1].name, amount: 600.15 },
    { memberId: members[2].id, memberName: members[2].name, amount: 600.1 },
    { memberId: members[3].id, memberName: members[3].name, amount: 0 },
  ]);
  assert(ok.valid, 'Custom split matching 1950.50 should succeed');
  assertEqual(ok.splits.length, 3, 'Zero-share member filtered from persisted splits');
  assertEqual(sumAmounts(ok.splits.map((s) => s.amount)), 1950.5, 'Sum equals 1950.50');

  const short = calculateCustomSplits(100, [
    { memberId: members[0].id, memberName: members[0].name, amount: 49.99 },
    { memberId: members[1].id, memberName: members[1].name, amount: 50 },
  ]);
  assert(!short.valid && Boolean(short.error?.includes('short')), 'Short by 0.01 rejected');

  const over = calculateCustomSplits(100, [
    { memberId: members[0].id, memberName: members[0].name, amount: 50.01 },
    { memberId: members[1].id, memberName: members[1].name, amount: 50 },
  ]);
  assert(!over.valid && Boolean(over.error?.includes('over')), 'Over by 0.01 rejected');
}, stats);

// 4. Percentage split tests (Hamilton largest-remainder + basis points)
runTest('calculatePercentageSplits reconciles repeating and fractional percentages exactly', () => {
  const members3 = makeMembers(3);
  const res3 = calculatePercentageSplits(1000, [
    { memberId: members3[0].id, memberName: members3[0].name, percentage: 33.33 },
    { memberId: members3[1].id, memberName: members3[1].name, percentage: 33.33 },
    { memberId: members3[2].id, memberName: members3[2].name, percentage: 33.34 },
  ]);
  assert(res3.valid, '33.33 / 33.33 / 33.34 valid');
  assertEqual(sumAmounts(res3.splits.map((s) => s.amount)), 1000, 'Sum equals 1000.00');

  const members6 = makeMembers(6);
  const res6 = calculatePercentageSplits(3777.77, [
    { memberId: members6[0].id, memberName: members6[0].name, percentage: 19.9 },
    { memberId: members6[1].id, memberName: members6[1].name, percentage: 20.1 },
    { memberId: members6[2].id, memberName: members6[2].name, percentage: 15.5 },
    { memberId: members6[3].id, memberName: members6[3].name, percentage: 14.5 },
    { memberId: members6[4].id, memberName: members6[4].name, percentage: 18.25 },
    { memberId: members6[5].id, memberName: members6[5].name, percentage: 11.75 },
  ]);
  assert(res6.valid, '6-way fractional percentage valid');
  assertEqual(sumAmounts(res6.splits.map((s) => s.amount)), 3777.77, 'Sum equals 3777.77');

  const badPct = calculatePercentageSplits(500, [
    { memberId: members3[0].id, memberName: members3[0].name, percentage: 50 },
    { memberId: members3[1].id, memberName: members3[1].name, percentage: 49.9 },
  ]);
  assert(!badPct.valid, '99.90% rejected');
}, stats);

// 5. Settlement optimizer exact-pair cancellation & transfer bound
runTest('calculateMinimumTransactions performs exact-pair cancellation and minimizes transfers', () => {
  const balances = [
    { memberId: 'a', memberName: 'A', totalPaid: 0, totalShare: 200, settledOut: 0, settledIn: 0, netBalance: -200 },
    { memberId: 'b', memberName: 'B', totalPaid: 0, totalShare: 200, settledOut: 0, settledIn: 0, netBalance: -200 },
    { memberId: 'c', memberName: 'C', totalPaid: 0, totalShare: 300, settledOut: 0, settledIn: 0, netBalance: -300 },
    { memberId: 'd', memberName: 'D', totalPaid: 400, totalShare: 0, settledOut: 0, settledIn: 0, netBalance: 400 },
    { memberId: 'e', memberName: 'E', totalPaid: 300, totalShare: 0, settledOut: 0, settledIn: 0, netBalance: 300 },
  ];
  const txs = calculateMinimumTransactions(balances);
  assertEqual(txs.length, 3, 'Exact pair C(300)->E(300) yields 3 transfers instead of 4');
  assertEqual(sumAmounts(txs.map((t) => t.amount)), 700, 'Total transfer amount equals 700');
}, stats);

// 6. Multi-group-size & multi-expense ledger reconciliation tests
runTest('reconcileGroupLedger balances 2, 3, 5, and 7 members with mixed split types & settlements', () => {
  const scenarios = [
    { memberCount: 2, amounts: [450.5, 199.99, 75] },
    { memberCount: 3, amounts: [100, 500, 1234.56, 89.99, 300.01] },
    { memberCount: 5, amounts: [1200, 333.33, 450.75, 899, 2500, 77.77, 150, 640] },
    { memberCount: 7, amounts: [999.99, 1450, 210.5, 875.25, 3200, 444.44, 19.99, 600, 125, 810, 55.55, 720] },
  ];

  for (const sc of scenarios) {
    const members = makeMembers(sc.memberCount);
    const expenses: Expense[] = sc.amounts.map((amt, idx) => {
      const payer = members[idx % sc.memberCount];
      const splitMode = idx % 3;
      let splits = calculateEqualSplits(amt, members).splits;
      let splitType: Expense['splitType'] = 'equal';

      if (splitMode === 1 && members.length >= 2) {
        splitType = 'percentage';
        const firstPct = 40;
        const restCount = members.length - 1;
        const baseRest = Math.floor(((100 - firstPct) / restCount) * 100) / 100;
        const rem = Number((100 - firstPct - baseRest * restCount).toFixed(2));
        const pctRes = calculatePercentageSplits(
          amt,
          members.map((m, mIdx) => ({
            memberId: m.id,
            memberName: m.name,
            percentage: mIdx === 0 ? firstPct : mIdx === 1 ? Number((baseRest + rem).toFixed(2)) : baseRest,
          }))
        );
        assert(pctRes.valid, `Percentage split valid for amt=${amt}`);
        splits = pctRes.splits;
      } else if (splitMode === 2 && members.length >= 2) {
        splitType = 'custom';
        const firstShare = fromMinorUnits(Math.floor(toMinorUnits(amt) / 2));
        const remParticipants = members.slice(1);
        const remAmount = fromMinorUnits(toMinorUnits(amt) - toMinorUnits(firstShare));
        const remEq = calculateEqualSplits(remAmount, remParticipants).splits;
        const customRes = calculateCustomSplits(amt, [
          { memberId: members[0].id, memberName: members[0].name, amount: firstShare },
          ...remEq.map((s) => ({ memberId: s.memberId, memberName: s.memberName, amount: s.amount })),
        ]);
        assert(customRes.valid, `Custom split valid for amt=${amt}`);
        splits = customRes.splits;
      }

      return {
        id: `test_exp_${sc.memberCount}_${idx}`,
        groupId: `test_grp_${sc.memberCount}`,
        description: `Expense ${idx + 1}`,
        amount: amt,
        category: 'Food',
        date: '2026-12-01',
        paidById: payer.id,
        paidByName: payer.name,
        splitType,
        splits,
        createdBy: members[0].id,
      };
    });

    // Apply 1 partial settlement before running reconciliation
    const initialBalances = computeGroupBalances(members, expenses, []);
    const initialTx = calculateMinimumTransactions(initialBalances);
    const settlements: Settlement[] =
      initialTx.length > 0
        ? [
            {
              id: `partial_stl_${sc.memberCount}`,
              groupId: `test_grp_${sc.memberCount}`,
              fromMemberId: initialTx[0].fromMemberId,
              fromMemberName: initialTx[0].fromMemberName,
              toMemberId: initialTx[0].toMemberId,
              toMemberName: initialTx[0].toMemberName,
              amount: fromMinorUnits(Math.max(1, Math.floor(toMinorUnits(initialTx[0].amount) / 2))),
              settledAt: '2026-12-05',
              confirmedBy: members[0].id,
              status: 'completed',
            },
          ]
        : [];

    const report = reconcileGroupLedger(members, expenses, settlements);
    assert(report.expenseSplitsMatch, `All expense splits match amounts (${sc.memberCount} members)`);
    assertEqual(report.totalCreditsMinor, report.totalDebitsMinor, `Credits == Debits (${sc.memberCount} members)`);
    assertEqual(report.netSumMinor, 0, `Zero-sum balance invariant (${sc.memberCount} members)`);
    assertEqual(report.suggestedTotalMinor, report.totalCreditsMinor, `Suggested total reconciles credits`);
    assert(report.suggestedTransactions.length <= sc.memberCount - 1, `Transfer count <= N - 1`);
    assert(report.reconciledZeroAfterSettlement, `All balances zero out after suggested settlements`);
    assert(report.isBalanced, `Full reconciliation passes (${sc.memberCount} members)`);
  }
}, stats);

// 7. Deterministic multi-size stress sweep (2..8 members, subset participants)
runTest('25 randomized group scenarios preserve exact credits/debits reconciliation', () => {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let run = 0; run < 25; run += 1) {
    const memberCount = 2 + (run % 7); // 2..8 members
    const expenseCount = 1 + Math.floor(rand() * 14);
    const members = makeMembers(memberCount);
    const expenses: Expense[] = [];

    for (let e = 0; e < expenseCount; e += 1) {
      const amt = fromMinorUnits(100 + Math.floor(rand() * 50000));
      const payer = members[Math.floor(rand() * memberCount)];
      const subsetCount = 1 + Math.floor(rand() * memberCount);
      const subset = members.slice(0, subsetCount);
      const eq = calculateEqualSplits(amt, subset);
      assert(eq.valid, `Random equal split valid (run=${run}, e=${e})`);
      expenses.push({
        id: `rnd_${run}_${e}`,
        groupId: `rnd_grp_${run}`,
        description: `Item ${e}`,
        amount: amt,
        category: 'Other',
        date: '2026-12-01',
        paidById: payer.id,
        paidByName: payer.name,
        splitType: 'equal',
        splits: eq.splits,
        createdBy: members[0].id,
      });
    }

    const report = reconcileGroupLedger(members, expenses, []);
    assert(report.isBalanced, `Randomized scenario ${run} (${memberCount} members, ${expenseCount} expenses) must reconcile`);
  }
}, stats);

// 8. Multi-category & multi-split-mode comprehensive group reconciliation check
runTest('multi-group fixture covering all 7 categories and 3 split types reconciles exactly', () => {
  const members = makeMembers(5);
  const amounts = [1250, 480.25, 3200, 799.99, 640.5, 1120, 315.75];
  const expenses: Expense[] = EXPENSE_CATEGORIES.map((category, idx) => {
    const amt = amounts[idx];
    const payer = members[idx % members.length];
    const splitType = idx % 3 === 0 ? 'equal' : idx % 3 === 1 ? 'custom' : 'percentage';
    const splits =
      splitType === 'equal'
        ? calculateEqualSplits(amt, members).splits
        : splitType === 'percentage'
          ? calculatePercentageSplits(amt, [
              { memberId: members[0].id, memberName: members[0].name, percentage: 30 },
              { memberId: members[1].id, memberName: members[1].name, percentage: 25 },
              { memberId: members[2].id, memberName: members[2].name, percentage: 20 },
              { memberId: members[3].id, memberName: members[3].name, percentage: 15 },
              { memberId: members[4].id, memberName: members[4].name, percentage: 10 },
            ]).splits
          : calculateCustomSplits(amt, [
              { memberId: members[0].id, memberName: members[0].name, amount: fromMinorUnits(Math.floor(toMinorUnits(amt) / 2)) },
              ...calculateEqualSplits(
                fromMinorUnits(toMinorUnits(amt) - Math.floor(toMinorUnits(amt) / 2)),
                members.slice(1)
              ).splits.map((s) => ({
                memberId: s.memberId,
                memberName: s.memberName,
                amount: s.amount,
              })),
            ]).splits;

    return {
      id: `cat_exp_${idx}`,
      groupId: 'grp_comprehensive',
      description: `${category} expense`,
      amount: amt,
      category,
      date: `2026-11-${String(idx + 10).padStart(2, '0')}`,
      paidById: payer.id,
      paidByName: payer.name,
      splitType,
      splits,
      createdBy: members[0].id,
    };
  });

  const categoriesSeen = new Set(expenses.map((e) => e.category));
  assertEqual(categoriesSeen.size, 7, 'Covers all 7 expense categories');
  const splitTypesSeen = new Set(expenses.map((e) => e.splitType));
  assertEqual(splitTypesSeen.size, 3, 'Covers equal, custom, and percentage splits');

  const initialBalances = computeGroupBalances(members, expenses, []);
  const suggested = calculateMinimumTransactions(initialBalances);
  const partialSettlements: Settlement[] =
    suggested.length > 0
      ? [
          {
            id: 'stl_partial_1',
            groupId: 'grp_comprehensive',
            fromMemberId: suggested[0].fromMemberId,
            fromMemberName: suggested[0].fromMemberName,
            toMemberId: suggested[0].toMemberId,
            toMemberName: suggested[0].toMemberName,
            amount: suggested[0].amount,
            settledAt: '2026-11-25',
            confirmedBy: members[0].id,
            status: 'completed',
          },
        ]
      : [];

  const report = reconcileGroupLedger(members, expenses, partialSettlements);
  assert(report.isBalanced, 'Comprehensive multi-category ledger reconciles exactly');
}, stats);

// 9. Budget health threshold tests
runTest('getBudgetHealthStatus classifies healthy, 80% warning, and exceeded states', () => {
  assertEqual(getBudgetHealthStatus(799, 1000), 'healthy', '79.9% is healthy');
  assertEqual(getBudgetHealthStatus(800, 1000), 'warning', '80.0% triggers warning');
  assertEqual(getBudgetHealthStatus(1000, 1000), 'warning', '100.0% is at limit warning');
  assertEqual(getBudgetHealthStatus(1000.01, 1000), 'exceeded', '>100% is exceeded');
  assertEqual(getBudgetHealthStatus(500, 0), 'healthy', 'Zero limit does not false-alert');
}, stats);

// 10. Multi-currency exchange rate conversion & cross-rate tests
runTest('convertWithExchangeRate and getCrossRate compute accurate minor-unit conversions', () => {
  const snapshot = getDefaultExchangeRateSnapshot();

  assertEqual(getCrossRate('EUR', 'EUR', snapshot.rates), 1, 'Same-currency cross rate is 1');
  const eurToInr = lookupExchangeRate('EUR', 'INR', snapshot);
  assertEqual(eurToInr, Number((84.5 / 0.92).toFixed(6)), 'EUR -> INR cross rate uses USD anchor');

  const eurToJpy = lookupExchangeRate('EUR', 'JPY', snapshot);
  assertEqual(eurToJpy, Number((151.0 / 0.92).toFixed(6)), 'EUR -> JPY cross rate uses USD anchor');

  assertEqual(convertWithExchangeRate(100, 91.847826), 9184.78, 'EUR 100 converts to INR 9184.78');
  assertEqual(convertWithExchangeRate(15800, 0.006623), 104.64, 'JPY 15800 converts to USD 104.64');
  assertEqual(convertWithExchangeRate(2450, 0.022965), 56.26, 'THB 2450 converts to GBP 56.26');
  assertEqual(convertWithExchangeRate(100, 0), 0, 'Zero exchange rate yields 0');
  assertEqual(convertWithExchangeRate(100, -1.5), 0, 'Negative exchange rate yields 0');
  assertEqual(convertCurrencyAmount(250, 'USD', 'USD', snapshot), 250, 'Same-currency conversion preserves amount');
  assertEqual(
    convertCurrencyAmount(100, 'USD', 'INR', snapshot),
    8450,
    'USD 100 converts cleanly via fallback snapshot'
  );
}, stats);

// 11. International multi-currency trip ledger reconciliation
runTest('international trip with EUR, JPY, THB, and USD bills reconciles exactly in INR base currency', () => {
  const members = makeMembers(4);
  const snapshot = getDefaultExchangeRateSnapshot();

  const foreignReceipts: Array<{
    originalAmount: number;
    currency: 'EUR' | 'JPY' | 'THB' | 'USD';
    category: Expense['category'];
    payerIdx: number;
    mode: 'equal' | 'percentage' | 'custom';
  }> = [
    { originalAmount: 184.5, currency: 'EUR', category: 'Accommodation', payerIdx: 0, mode: 'equal' },
    { originalAmount: 24600, currency: 'JPY', category: 'Food', payerIdx: 1, mode: 'percentage' },
    { originalAmount: 4290, currency: 'THB', category: 'Transportation', payerIdx: 2, mode: 'custom' },
    { originalAmount: 135.75, currency: 'USD', category: 'Entertainment', payerIdx: 3, mode: 'equal' },
  ];

  const expenses: Expense[] = foreignReceipts.map((item, idx) => {
    const rate = lookupExchangeRate(item.currency, 'INR', snapshot);
    const convertedInr = convertWithExchangeRate(item.originalAmount, rate);
    const payer = members[item.payerIdx];

    const splits =
      item.mode === 'equal'
        ? calculateEqualSplits(convertedInr, members).splits
        : item.mode === 'percentage'
          ? calculatePercentageSplits(convertedInr, [
              { memberId: members[0].id, memberName: members[0].name, percentage: 35 },
              { memberId: members[1].id, memberName: members[1].name, percentage: 25 },
              { memberId: members[2].id, memberName: members[2].name, percentage: 25 },
              { memberId: members[3].id, memberName: members[3].name, percentage: 15 },
            ]).splits
          : calculateCustomSplits(convertedInr, [
              {
                memberId: members[0].id,
                memberName: members[0].name,
                amount: fromMinorUnits(Math.floor(toMinorUnits(convertedInr) / 2)),
              },
              ...calculateEqualSplits(
                fromMinorUnits(toMinorUnits(convertedInr) - Math.floor(toMinorUnits(convertedInr) / 2)),
                members.slice(1)
              ).splits.map((s) => ({
                memberId: s.memberId,
                memberName: s.memberName,
                amount: s.amount,
              })),
            ]).splits;

    return {
      id: `fx_exp_${idx}`,
      groupId: 'grp_intl_trip',
      description: `Trip ${item.category} (${item.currency})`,
      amount: convertedInr,
      currency: item.currency,
      originalAmount: item.originalAmount,
      exchangeRate: rate,
      category: item.category,
      date: `2026-12-0${idx + 1}`,
      paidById: payer.id,
      paidByName: payer.name,
      splitType: item.mode,
      splits,
      createdBy: members[0].id,
    };
  });

  const initialBalances = computeGroupBalances(members, expenses, []);
  const suggested = calculateMinimumTransactions(initialBalances);
  assert(suggested.length > 0, 'International trip generates minimum settlement transfers');

  const partialSettlement: Settlement = {
    id: 'fx_stl_1',
    groupId: 'grp_intl_trip',
    fromMemberId: suggested[0].fromMemberId,
    fromMemberName: suggested[0].fromMemberName,
    toMemberId: suggested[0].toMemberId,
    toMemberName: suggested[0].toMemberName,
    amount: fromMinorUnits(Math.max(1, Math.floor(toMinorUnits(suggested[0].amount) / 2))),
    currency: 'INR',
    settledAt: '2026-12-09',
    confirmedBy: members[0].id,
    status: 'completed',
  };

  const report = reconcileGroupLedger(members, expenses, [partialSettlement]);
  assert(report.expenseSplitsMatch, 'All converted foreign expense splits match converted INR ledger amounts');
  assertEqual(report.totalCreditsMinor, report.totalDebitsMinor, 'Converted trip credits equal debits');
  assertEqual(report.netSumMinor, 0, 'Zero-sum invariant holds across multi-currency expenses');
  assert(report.reconciledZeroAfterSettlement, 'Balances zero out after suggested transfers');
  assert(report.isBalanced, 'Full international trip ledger passes reconciliation');
}, stats);

console.log(`\nFinancial Engine Audit Summary: ${stats.passed} passed, ${stats.failed} failed`);
if (stats.failed > 0) {
  process.exit(1);
}

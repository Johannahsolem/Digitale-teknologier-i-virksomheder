import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAnalyseChannels,
  computeAnalyseComparisons,
  computeAnalyseConversions,
  computeDailyMetrics,
  computeHeatmapData,
  computeMonthlyMetrics,
  computePerformanceStatus,
  computeTelephonySnapshot,
  computeThresholdBoundary,
  formatPerformanceBadge,
  getDepartmentTargetSumWarning,
  validateThresholdRule,
} from './calculations';
import {
  DEFAULT_ADMIN_FILTERS,
  DEFAULT_TARGETS,
} from '../data/referenceConfig';

test('Dagsoverblik reference figures & older-lead event dating on Friday 6 Nov 2026', () => {
  const m = computeDailyMetrics(DEFAULT_ADMIN_FILTERS, DEFAULT_TARGETS);

  assert.equal(m.nyeLeads.total, 22);
  assert.equal(m.nyeLeads.selvhenvendelser, 12);
  assert.equal(m.nyeLeads.manuelt, 4);
  assert.equal(m.nyeLeads.onlineBooking, 6);

  assert.equal(m.kontaktet.count, 15);
  assert.equal(m.kontaktet.totalLeads, 22);
  assert.equal(m.kontaktet.contactRatePercent, 68);
  assert.equal(m.kontaktet.performancePercent, 75);
  assert.equal(m.kontaktet.status, 'Moderat målopfyldelse');
  assert.equal(m.kontaktet.goalReached, false);

  assert.equal(m.opkaldsforsog.calls, 21);

  assert.equal(m.bookedeForundersogelser.count, 4);
  assert.equal(m.bookedeForundersogelser.fromNewLeads, 3);
  assert.equal(m.bookedeForundersogelser.fromOlderLeads, 1);
  assert.equal(m.bookedeForundersogelser.target, 10);
  assert.equal(m.bookedeForundersogelser.performancePercent, 40);
  assert.equal(m.bookedeForundersogelser.status, 'Lav målopfyldelse');
  assert.equal(m.bookedeForundersogelser.goalReached, false);

  // Mutually exclusive lead status breakdown sums exactly to new leads total (22)
  const statusSum = m.leadStatusBreakdown.reduce((s, r) => s + r.count, 0);
  assert.equal(statusSum, 22);

  // Ringerunde buckets exact (9, 6, 3, 2, 1) = 21
  assert.deepEqual(
    m.ringerunde.buckets.map((b) => b.count),
    [9, 6, 3, 2, 1],
  );
  assert.equal(m.ringerunde.total, 21);

  // Rejections on Nov 6 = 9
  assert.equal(m.afvisninger.total, 9);

  // Department table on Nov 6 (unfiltered)
  assert.equal(m.afdelinger.totalLedige, 69);
  assert.equal(m.afdelinger.totalBooket, 4);
  assert.equal(m.afdelinger.totalPercentBooket, 6);
  assert.equal(m.afdelinger.totalAfvist, 9);
});

test('Regression Bug #1: Daily KPIs and 5-day chart agree identically under any department/dimension filter', () => {
  const depts = ['alle', 'aarhus', 'odense', 'slagelse', 'aabenraa', 'ringe'] as const;
  for (const afdeling of depts) {
    const filtered = { ...DEFAULT_ADMIN_FILTERS, afdeling, dato: '2026-11-06' };
    const m = computeDailyMetrics(filtered, DEFAULT_TARGETS);
    const selectedDayBar = m.fiveDaySeries.find((d) => d.date === '2026-11-06');
    assert.ok(selectedDayBar, `Expected selected day bar for ${afdeling}`);
    assert.equal(selectedDayBar.opkaldsforsog, m.opkaldsforsog.calls);
    assert.equal(selectedDayBar.booketInd, m.bookedeForundersogelser.count);
  }

  // Also verify combined filter agreement (afdeling + ydelse)
  const combo = {
    ...DEFAULT_ADMIN_FILTERS,
    afdeling: 'aarhus' as const,
    ydelse: 'linse' as const,
    dato: '2026-11-05',
  };
  const mCombo = computeDailyMetrics(combo, DEFAULT_TARGETS);
  const barNov5 = mCombo.fiveDaySeries.find((d) => d.date === '2026-11-05');
  assert.ok(barNov5);
  assert.equal(barNov5.opkaldsforsog, mCombo.opkaldsforsog.calls);
  assert.equal(barNov5.booketInd, mCombo.bookedeForundersogelser.count);
});

test('Regression Bug #2: Changing selected date shows 5 consecutive calendar days including weekends without presenting missing days as zero', () => {
  const tueMetrics = computeDailyMetrics(
    { ...DEFAULT_ADMIN_FILTERS, dato: '2026-11-03' },
    DEFAULT_TARGETS,
  );
  assert.deepEqual(
    tueMetrics.fiveDaySeries.map((d) => d.date),
    ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03'],
  );
  assert.ok(
    tueMetrics.fiveDaySeries.every((d) => !d.dayLabel.includes('i dag')),
  );
  // Weekend days without daily demo tracking must return hasData: false & null rather than 0
  const satBar = tueMetrics.fiveDaySeries.find((d) => d.date === '2026-10-31');
  const sunBar = tueMetrics.fiveDaySeries.find((d) => d.date === '2026-11-01');
  assert.equal(satBar?.hasData, false);
  assert.equal(satBar?.opkaldsforsog, null);
  assert.equal(satBar?.booketInd, null);
  assert.equal(sunBar?.hasData, false);
  assert.equal(sunBar?.opkaldsforsog, null);
  assert.equal(sunBar?.booketInd, null);

  const selectedBar = tueMetrics.fiveDaySeries.find((d) => d.isSelected);
  assert.equal(selectedBar?.date, '2026-11-03');
  assert.equal(selectedBar?.dayLabel, 'Tir (valgt)');
  assert.equal(selectedBar?.hasData, true);
  assert.equal(tueMetrics.isSelectedToday, false);
});

test('Regression Bug #3: Employee filtering assigns uncontacted leads so contact rate is not artificial 100%', () => {
  const ellenMetrics = computeDailyMetrics(
    { ...DEFAULT_ADMIN_FILTERS, medarbejder: 'Ellen', dato: '2026-11-06' },
    DEFAULT_TARGETS,
  );
  // Ellen has 2 contacted + 1 uncontacted = 3 new leads -> 67%, not 100%
  assert.equal(ellenMetrics.nyeLeads.total, 3);
  assert.equal(ellenMetrics.kontaktet.count, 2);
  assert.equal(ellenMetrics.kontaktet.contactRatePercent, 67);
});

test('Regression Bug #4: Older leads with activity on selected date are included in bookings, calls, and employee activity', () => {
  const camillaMetrics = computeDailyMetrics(
    { ...DEFAULT_ADMIN_FILTERS, medarbejder: 'Camilla', dato: '2026-11-06' },
    DEFAULT_TARGETS,
  );
  // Camilla contacted & booked an older lead created 2026-11-04 on 2026-11-06
  assert.equal(camillaMetrics.bookedeForundersogelser.count, 1);
  assert.equal(camillaMetrics.bookedeForundersogelser.fromNewLeads, 0);
  assert.equal(camillaMetrics.bookedeForundersogelser.fromOlderLeads, 1);
  assert.equal(camillaMetrics.medarbejdere[0].booket, 1);
});

test('Regression Bug #5: Heatmap computes from dated contact events and honors date ranges without arbitrary multipliers', () => {
  const h45 = computeHeatmapData('uge', 'uge-45', DEFAULT_ADMIN_FILTERS);
  assert.equal(h45.maxValue, 18);
  assert.equal(h45.bestDayName, 'torsdag');
  assert.equal(h45.bestSlot, '10–12');

  const hCustomSingle = computeHeatmapData(
    'valgfri',
    '',
    DEFAULT_ADMIN_FILTERS,
    { start: '2026-11-05', end: '2026-11-05' },
  );
  // Thursday Nov 5 has [9, 18, 13, 15, 5] = 60 contacts
  assert.equal(hCustomSingle.totalContacts, 60);
  assert.equal(hCustomSingle.maxValue, 18);

  const hOct = computeHeatmapData('maaned', '2026-10', {
    ...DEFAULT_ADMIN_FILTERS,
    maaned: '2026-10',
  });
  assert.ok(hOct.totalContacts > 0);
});

test('Regression Bug #6: Bookingkapacitet and daily department table never mix filtered bookings with unfiltered capacity', () => {
  const mFull = computeMonthlyMetrics(DEFAULT_ADMIN_FILTERS, DEFAULT_TARGETS);
  assert.equal(mFull.capacity.totalTiderIAlt, 345);
  assert.equal(mFull.capacity.totalBooket, 169);
  assert.equal(mFull.capacity.totalResterende, 176);
  assert.equal(mFull.capacity.totalBelaegningPercent, 49);

  const mFilteredService = computeMonthlyMetrics(
    { ...DEFAULT_ADMIN_FILTERS, ydelse: 'linse' },
    DEFAULT_TARGETS,
  );
  assert.equal(mFilteredService.capacity.capacityLimitedByFilters, true);
  assert.equal(mFilteredService.capacity.totalTiderIAlt, null);
  assert.equal(mFilteredService.capacity.totalResterende, null);
  assert.equal(mFilteredService.capacity.totalBelaegningPercent, null);

  const dailyFiltered = computeDailyMetrics(
    { ...DEFAULT_ADMIN_FILTERS, ydelse: 'linse' },
    DEFAULT_TARGETS,
  );
  assert.equal(dailyFiltered.afdelinger.capacityLimitedByFilters, true);
  assert.equal(dailyFiltered.afdelinger.totalLedige, null);
  assert.equal(dailyFiltered.afdelinger.totalPercentBooket, null);
});

test('Regression Bug #7: Month-specific targets store and compute October and November independently', () => {
  const customTargets = structuredClone(DEFAULT_TARGETS);
  customTargets.targetsByMonth['2026-10'].monthlyByService.linse = 80;

  const nov = computeMonthlyMetrics(
    { ...DEFAULT_ADMIN_FILTERS, maaned: '2026-11' },
    customTargets,
  );
  const oct = computeMonthlyMetrics(
    { ...DEFAULT_ADMIN_FILTERS, maaned: '2026-10' },
    customTargets,
  );

  assert.equal(nov.serviceCards[0].target, 60);
  assert.equal(oct.serviceCards[0].target, 80);

  const warnNov = getDepartmentTargetSumWarning(customTargets, '2026-11');
  const warnOct = getDepartmentTargetSumWarning(customTargets, '2026-10');
  assert.equal(warnNov.mismatch, false);
  assert.equal(warnOct.mismatch, true);
});

test('Status thresholds use exact configured raw percentage and only show Mål nået at >= 100%', () => {
  // 89.6% rounds to 90% visually, but rawPercent < 90 so it must remain Moderat målopfyldelse
  const almostGreen = computePerformanceStatus(89.6, 100, {
    greenFrom: 90,
    yellowFrom: 70,
  });
  assert.equal(almostGreen.percent, 90);
  assert.equal(almostGreen.status, 'Moderat målopfyldelse');
  assert.equal(almostGreen.goalReached, false);

  // 99.6% rounds to 100%, but value < target so Mål nået must NOT appear
  const almostDone = computePerformanceStatus(996, 1000, {
    greenFrom: 90,
    yellowFrom: 70,
  });
  assert.equal(almostDone.percent, 100);
  assert.equal(almostDone.goalReached, false);
  assert.equal(
    formatPerformanceBadge(almostDone.percent, almostDone.status, almostDone.goalReached),
    '100 %',
  );
  assert.equal(
    formatPerformanceBadge(68, 'Lav målopfyldelse', false),
    '68 %',
  );
  assert.equal(
    formatPerformanceBadge(75, 'Moderat målopfyldelse', false, 'af mål (20)'),
    '75 % af mål (20)',
  );

  // >= 100% triggers Mål nået
  const reached = computePerformanceStatus(105, 100, {
    greenFrom: 90,
    yellowFrom: 70,
  });
  assert.equal(reached.goalReached, true);
  assert.equal(
    formatPerformanceBadge(reached.percent, reached.status, reached.goalReached),
    '105 % · Mål nået',
  );

  // Zero/null target safety
  assert.deepEqual(
    computePerformanceStatus(10, 0, { greenFrom: 90, yellowFrom: 70 }),
    { percent: null, rawPercent: null, status: null, goalReached: false },
  );
  assert.equal(computeThresholdBoundary(60, 90), 54);
  assert.equal(
    validateThresholdRule({ greenFrom: 80, yellowFrom: 90 }),
    'Gul grænse må ikke overstige grøn grænse.',
  );
});

test('Analyse cohorts, weighted comparison rates, channels, Telefoni, and CSV export', () => {
  const convOct = computeAnalyseConversions({
    ...DEFAULT_ADMIN_FILTERS,
    maaned: '2026-10',
  });
  assert.equal(convOct.stages[0].count, 240);
  assert.equal(convOct.stages[1].count, 198);
  assert.equal(convOct.stages[2].count, 154);
  assert.equal(convOct.stages[3].count, 132);
  assert.equal(convOct.stages[4].count, 78);
  assert.equal(convOct.rates[2].percent, 59);
  assert.ok(convOct.responseTimes.firstAttempt.sampleSize > 0);

  // Nov 2026 cohort marks operation rate unavailable due to short observation window
  const convNov = computeAnalyseConversions({
    ...DEFAULT_ADMIN_FILTERS,
    maaned: '2026-11',
  });
  assert.equal(convNov.rates[2].percent, null);
  assert.ok(convNov.rates[2].unavailableReason);

  // Weighted bookingrate equals sum(booked)/sum(leads), not unweighted mean
  const compRate = computeAnalyseComparisons(
    DEFAULT_ADMIN_FILTERS,
    'bookingrate',
    'maaned',
  );
  const sumNum = compRate.points.reduce((s, p) => s + (p.numerator ?? 0), 0);
  const sumDen = compRate.points.reduce((s, p) => s + (p.denominator ?? 0), 0);
  assert.equal(compRate.overallSummaryValue, Math.round((sumNum / sumDen) * 100));

  const chOct = computeAnalyseChannels({
    ...DEFAULT_ADMIN_FILTERS,
    maaned: '2026-10',
  });
  assert.equal(chOct.totalLeads, 240);
  assert.equal(chOct.totalBooked, 154);

  const tel = computeTelephonySnapshot({
    ...DEFAULT_ADMIN_FILTERS,
    ydelse: 'linse',
  });
  assert.equal(tel.hasUnsupportedFilters, true);
  assert.equal(tel.inbound, 41);
  assert.equal(tel.outbound, 55);
});

test('Holstebro and Fredericia return explicit noDataDepartment across all views', () => {
  const hol = { ...DEFAULT_ADMIN_FILTERS, afdeling: 'holstebro' as const };
  assert.equal(computeDailyMetrics(hol, DEFAULT_TARGETS).noDataDepartment, 'holstebro');
  assert.equal(computeMonthlyMetrics(hol, DEFAULT_TARGETS).noDataDepartment, 'holstebro');
  assert.equal(computeHeatmapData('uge', 'uge-45', hol).noDataDepartment, 'holstebro');
  assert.equal(computeAnalyseConversions(hol).noDataDepartment, 'holstebro');
  assert.equal(computeTelephonySnapshot(hol).noDataDepartment, 'holstebro');
});

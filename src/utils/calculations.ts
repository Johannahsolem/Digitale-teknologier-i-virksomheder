import {
  CHANNELS,
  DAILY_REJECTION_REASONS,
  DEPARTMENT_MAP,
  DEPARTMENTS,
  MONTHLY_REJECTION_REASONS,
  SELLERS,
  SERVICES,
  TIME_SLOTS,
} from '../data/referenceConfig';
import {
  CONTACT_EVENTS,
  DAILY_CAPACITY_BY_DATE,
  DAY_INFO_LABELS,
  DEMO_LEADS,
  FULL_DAY_NAMES,
  MONTHLY_SNAPSHOTS,
  TELEPHONY_TODAY_SNAPSHOT,
  WEEKDAY_WINDOW_DAYS,
} from '../data/demoDataset';
import type {
  ChannelId,
  ComparisonAggregation,
  ComparisonMetric,
  DepartmentId,
  FilterState,
  HeatmapMatrix,
  HeatmapPeriodType,
  LeadRecord,
  LeadStatus,
  MonthTargetConfig,
  PerformanceStatus,
  SellerName,
  ServiceId,
  TargetConfig,
  ThresholdRule,
  TimeSlot,
} from '../types/dashboard';

export function computePercent(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((value / total) * 100);
}

export function computePerformanceStatus(
  value: number,
  target: number | null | undefined,
  rule: ThresholdRule,
): {
  percent: number | null;
  rawPercent: number | null;
  status: PerformanceStatus | null;
  goalReached: boolean;
} {
  if (target == null || target <= 0) {
    return { percent: null, rawPercent: null, status: null, goalReached: false };
  }
  const rawPercent = (value / target) * 100;
  const percent = Math.round(rawPercent);
  const goalReached = rawPercent >= 100;

  if (rawPercent >= rule.greenFrom) {
    return { percent, rawPercent, status: 'Høj målopfyldelse', goalReached };
  }
  if (rawPercent >= rule.yellowFrom) {
    return { percent, rawPercent, status: 'Moderat målopfyldelse', goalReached };
  }
  return { percent, rawPercent, status: 'Lav målopfyldelse', goalReached };
}

export function formatPerformanceBadge(
  percent: number | null,
  status: PerformanceStatus | null,
  goalReached: boolean,
  prefixLabel?: string,
): string | undefined {
  if (percent === null || status === null) return undefined;
  const base = prefixLabel ? `${percent} % ${prefixLabel}` : `${percent} %`;
  return goalReached ? `${base} · Mål nået` : base;
}

export function computeThresholdBoundary(
  target: number | null,
  percentThreshold: number,
): number | null {
  if (target == null || target < 0) return null;
  return Math.round((target * percentThreshold) / 100);
}

export function validateThresholdRule(rule: ThresholdRule): string | null {
  if (
    Number.isNaN(rule.greenFrom) ||
    Number.isNaN(rule.yellowFrom) ||
    rule.greenFrom < 0 ||
    rule.greenFrom > 200 ||
    rule.yellowFrom < 0 ||
    rule.yellowFrom > 200
  ) {
    return 'Grænseværdier skal være mellem 0 % og 200 %.';
  }
  if (rule.yellowFrom > rule.greenFrom) {
    return 'Gul grænse må ikke overstige grøn grænse.';
  }
  return null;
}

export function isNoDataDepartmentSelected(
  afdeling: DepartmentId | 'alle',
): boolean {
  if (afdeling === 'alle') return false;
  return !DEPARTMENT_MAP[afdeling].hasData;
}

export function isDefaultScope(filters: FilterState): boolean {
  return (
    filters.ydelse === 'alle' &&
    filters.kanal === 'alle' &&
    filters.afdeling === 'alle' &&
    filters.medarbejder === 'alle'
  );
}

export function hasSecondaryDimensionFilters(filters: FilterState): boolean {
  return !isDefaultScope(filters);
}

export function getMonthTargets(
  targets: TargetConfig,
  month: string,
): MonthTargetConfig {
  return (
    targets.targetsByMonth[month] ??
    targets.targetsByMonth['2026-11'] ?? {
      monthlyByService: { linse: 60, ojenlag: 100, ojenlaege: 50 },
      monthlyByDepartment: {
        aarhus: 75,
        odense: 50,
        slagelse: 35,
        aabenraa: 30,
        ringe: 20,
        holstebro: null,
        fredericia: null,
      },
    }
  );
}

function matchesDimensions(
  item: {
    department: DepartmentId;
    service: ServiceId;
    channel: ChannelId;
    seller?: SellerName | null;
    assignedSeller?: SellerName | null;
  },
  filters: FilterState,
): boolean {
  if (filters.afdeling !== 'alle' && item.department !== filters.afdeling) {
    return false;
  }
  if (filters.ydelse !== 'alle' && item.service !== filters.ydelse) {
    return false;
  }
  if (filters.kanal !== 'alle' && item.channel !== filters.kanal) {
    return false;
  }
  const person = item.assignedSeller ?? item.seller ?? null;
  if (filters.medarbejder !== 'alle' && person !== filters.medarbejder) {
    return false;
  }
  return true;
}

export function classifyLeadStatusAtDate(
  lead: LeadRecord,
  asOfDate: string,
): LeadStatus {
  if (lead.bookedAt && lead.bookedAt <= asOfDate) {
    return 'Booket';
  }
  if (lead.rejectedAt && lead.rejectedAt <= asOfDate) {
    return 'Afvist';
  }
  if (lead.contactedAt && lead.contactedAt <= asOfDate) {
    return 'Kontaktet – afventer afklaring';
  }
  const attemptsCount = lead.callAttempts.filter((a) => a.date <= asOfDate).length;
  if (attemptsCount > 0) {
    return 'Kontakt endnu ikke opnået';
  }
  return 'Afventer første kontakt';
}

export interface DailyComputedMetrics {
  selectedDate: string;
  dateLabel: string;
  isSelectedToday: boolean;
  isMondayWeekendCarryover: boolean;
  weekendSummaryText: string;
  noDataDepartment: DepartmentId | null;
  nyeLeads: {
    total: number;
    selvhenvendelser: number;
    manuelt: number;
    onlineBooking: number;
  };
  kontaktet: {
    count: number;
    totalLeads: number;
    contactRatePercent: number;
    target: number | null;
    performancePercent: number | null;
    status: PerformanceStatus | null;
    goalReached: boolean;
    weekendCount: number;
  };
  opkaldsforsog: {
    calls: number;
  };
  bookedeForundersogelser: {
    count: number;
    fromNewLeads: number;
    fromOlderLeads: number;
    target: number | null;
    performancePercent: number | null;
    status: PerformanceStatus | null;
    goalReached: boolean;
  };
  fiveDaySeries: {
    date: string;
    dayLabel: string;
    isSelected: boolean;
    hasData: boolean;
    opkaldsforsog: number | null;
    booketInd: number | null;
  }[];
  leadStatusBreakdown: {
    status: LeadStatus;
    count: number;
    percent: number;
  }[];
  ringerunde: {
    buckets: { bucket: 1 | 2 | 3 | 4 | 5; label: string; count: number }[];
    total: number;
    newLeadsNeedingAttention: number;
  };
  medarbejdere: {
    seller: SellerName;
    kontaktet: number;
    booket: number;
  }[];
  afvisninger: {
    rows: { reason: string; count: number; percent: number }[];
    total: number;
  };
  afdelinger: {
    rows: {
      id: DepartmentId;
      name: string;
      color: string;
      hasData: boolean;
      ledigeTider: number | null;
      booket: number | null;
      percentBooket: number | null;
      afvist: number | null;
    }[];
    totalLedige: number | null;
    totalBooket: number;
    totalPercentBooket: number | null;
    totalAfvist: number;
    capacityLimitedByFilters: boolean;
  };
}

export function computeDailyMetrics(
  filters: FilterState,
  targets: TargetConfig,
  chartYdelseOverride: ServiceId | 'alle' = 'alle',
): DailyComputedMetrics {
  const selectedDate = DAY_INFO_LABELS[filters.dato]
    ? filters.dato
    : '2026-11-06';
  const dayMeta = DAY_INFO_LABELS[selectedDate];
  const isSelectedToday = selectedDate === '2026-11-06';

  const noDataDept = isNoDataDepartmentSelected(filters.afdeling)
    ? (filters.afdeling as DepartmentId)
    : null;
  const isUnfiltered = isDefaultScope(filters);

  if (noDataDept) {
    return {
      selectedDate,
      dateLabel: dayMeta.dateLabel,
      isSelectedToday,
      isMondayWeekendCarryover: dayMeta.isMondayCarryover,
      weekendSummaryText: '',
      noDataDepartment: noDataDept,
      nyeLeads: { total: 0, selvhenvendelser: 0, manuelt: 0, onlineBooking: 0 },
      kontaktet: {
        count: 0,
        totalLeads: 0,
        contactRatePercent: 0,
        target: null,
        performancePercent: null,
        status: null,
        goalReached: false,
        weekendCount: 0,
      },
      opkaldsforsog: { calls: 0 },
      bookedeForundersogelser: {
        count: 0,
        fromNewLeads: 0,
        fromOlderLeads: 0,
        target: null,
        performancePercent: null,
        status: null,
        goalReached: false,
      },
      fiveDaySeries: [],
      leadStatusBreakdown: [],
      ringerunde: {
        buckets: ([1, 2, 3, 4, 5] as const).map((b) => ({
          bucket: b,
          label: `${b}. gang`,
          count: 0,
        })),
        total: 0,
        newLeadsNeedingAttention: 0,
      },
      medarbejdere: [],
      afvisninger: { rows: [], total: 0 },
      afdelinger: {
        rows: [],
        totalLedige: null,
        totalBooket: 0,
        totalPercentBooket: null,
        totalAfvist: 0,
        capacityLimitedByFilters: false,
      },
    };
  }

  // 1) New leads created on selectedDate (all have assignedSeller so Medarbejder filtering works accurately)
  const newLeadsToday = DEMO_LEADS.filter(
    (l) => l.createdAt === selectedDate && matchesDimensions(l, filters),
  );
  const selvhenvendelser = newLeadsToday.filter(
    (l) => l.creationMethod === 'selvhenvendelse',
  ).length;
  const manuelt = newLeadsToday.filter(
    (l) => l.creationMethod === 'manuelt',
  ).length;
  const onlineBooking = newLeadsToday.filter(
    (l) => l.creationMethod === 'online_booking',
  ).length;

  // 2) Kontaktede nye leads cohort (created selectedDate + contacted selectedDate, or Monday weekend carryover)
  const weekendCarryoverLeads =
    selectedDate === '2026-11-02'
      ? DEMO_LEADS.filter(
          (l) =>
            l.createdAt === '2026-11-01' &&
            l.contactedAt === '2026-11-02' &&
            matchesDimensions(l, filters),
        )
      : [];
  const contactedNewLeads = newLeadsToday.filter(
    (l) => l.contactedAt === selectedDate,
  );
  const contactedCount = contactedNewLeads.length;
  const weekendCount =
    contactedNewLeads.filter((l) => l.contactedInWeekend).length +
    weekendCarryoverLeads.length;

  const totalNewLeadsCount = newLeadsToday.length;
  const contactRatePercent = computePercent(contactedCount, totalNewLeadsCount);

  const dailyContactTarget = isUnfiltered
    ? targets.daily.nyeLeadsKontaktet
    : null;
  const dailyBookedTarget = isUnfiltered ? targets.daily.booketInd : null;

  const contactPerf = computePerformanceStatus(
    contactedCount,
    dailyContactTarget,
    targets.defaultThresholds,
  );

  // 3) Opkaldsforsøg on selectedDate across ALL leads (new + older)
  const callsOnDate = DEMO_LEADS.flatMap((l) =>
    l.callAttempts
      .filter((a) => a.date === selectedDate)
      .filter((a) => {
        if (filters.afdeling !== 'alle' && l.department !== filters.afdeling) {
          return false;
        }
        if (filters.ydelse !== 'alle' && l.service !== filters.ydelse) {
          return false;
        }
        if (filters.kanal !== 'alle' && l.channel !== filters.kanal) {
          return false;
        }
        if (
          filters.medarbejder !== 'alle' &&
          a.seller !== filters.medarbejder
        ) {
          return false;
        }
        return true;
      }),
  );

  // 4) Bookede forundersøgelser on selectedDate across ALL leads (new + older)
  const bookedOnDateLeads = DEMO_LEADS.filter(
    (l) => l.bookedAt === selectedDate && matchesDimensions(l, filters),
  );
  const bookedCount = bookedOnDateLeads.length;
  const fromNewLeads = bookedOnDateLeads.filter(
    (l) => l.createdAt === selectedDate,
  ).length;
  const fromOlderLeads = bookedCount - fromNewLeads;

  const bookedPerf = computePerformanceStatus(
    bookedCount,
    dailyBookedTarget,
    targets.defaultThresholds,
  );

  // 5) 5 consecutive calendar days ending on selectedDate — do not present missing days as zero activity
  const effectiveChartFilters: FilterState = {
    ...filters,
    ydelse: filters.ydelse !== 'alle' ? filters.ydelse : chartYdelseOverride,
  };
  const shiftDateDays = (dateStr: string, deltaDays: number): string => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
    const yy = dt.getUTCFullYear();
    const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const da = String(dt.getUTCDate()).padStart(2, '0');
    return `${yy}-${mo}-${da}`;
  };
  const shortWeekdays = ['Søn', 'Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør'] as const;
  const recordedSeriesDates = new Set<string>(WEEKDAY_WINDOW_DAYS);

  const windowDates = [-4, -3, -2, -1, 0].map((offset) =>
    shiftDateDays(selectedDate, offset),
  );

  const fiveDaySeries = windowDates.map((d) => {
    const [y, m, dayNum] = d.split('-').map(Number);
    const shortLabel =
      DAY_INFO_LABELS[d]?.shortLabel ??
      shortWeekdays[new Date(Date.UTC(y, m - 1, dayNum)).getUTCDay()];
    const isSel = d === selectedDate;
    const label = isSel ? `${shortLabel} (valgt)` : shortLabel;
    const hasData = recordedSeriesDates.has(d);

    if (!hasData) {
      return {
        date: d,
        dayLabel: label,
        isSelected: isSel,
        hasData: false,
        opkaldsforsog: null,
        booketInd: null,
      };
    }

    const opkaldsforsog = DEMO_LEADS.reduce((sum, l) => {
      if (
        effectiveChartFilters.afdeling !== 'alle' &&
        l.department !== effectiveChartFilters.afdeling
      ) {
        return sum;
      }
      if (
        effectiveChartFilters.ydelse !== 'alle' &&
        l.service !== effectiveChartFilters.ydelse
      ) {
        return sum;
      }
      if (
        effectiveChartFilters.kanal !== 'alle' &&
        l.channel !== effectiveChartFilters.kanal
      ) {
        return sum;
      }
      const matchingAttempts = l.callAttempts.filter(
        (a) =>
          a.date === d &&
          (effectiveChartFilters.medarbejder === 'alle' ||
            a.seller === effectiveChartFilters.medarbejder),
      ).length;
      return sum + matchingAttempts;
    }, 0);

    const booketInd = DEMO_LEADS.filter(
      (l) => l.bookedAt === d && matchesDimensions(l, effectiveChartFilters),
    ).length;

    return {
      date: d,
      dayLabel: label,
      isSelected: isSel,
      hasData: true,
      opkaldsforsog,
      booketInd,
    };
  });

  // 6) Mutually exclusive Lead Status Breakdown for new leads created on selectedDate
  const STATUS_ORDER: LeadStatus[] = [
    'Afventer første kontakt',
    'Kontakt endnu ikke opnået',
    'Kontaktet – afventer afklaring',
    'Booket',
    'Afvist',
  ];
  const statusCounts = new Map<LeadStatus, number>(
    STATUS_ORDER.map((s) => [s, 0]),
  );
  newLeadsToday.forEach((l) => {
    const st = classifyLeadStatusAtDate(l, selectedDate);
    statusCounts.set(st, (statusCounts.get(st) ?? 0) + 1);
  });
  const leadStatusBreakdown = STATUS_ORDER.map((st) => {
    const count = statusCounts.get(st) ?? 0;
    return {
      status: st,
      count,
      percent: computePercent(count, totalNewLeadsCount),
    };
  });
  const newLeadsNeedingAttention =
    (statusCounts.get('Afventer første kontakt') ?? 0) +
    (statusCounts.get('Kontakt endnu ikke opnået') ?? 0);

  // 7) Ringerunde: open uncontacted, unbooked, unrejected leads with >=1 call attempt up to selectedDate
  const openQueueLeads = DEMO_LEADS.filter((l) => {
    if (l.createdAt > selectedDate) return false;
    if (!matchesDimensions(l, filters)) return false;
    if (l.bookedAt && l.bookedAt <= selectedDate) return false;
    if (l.rejectedAt && l.rejectedAt <= selectedDate) return false;
    if (l.contactedAt && l.contactedAt <= selectedDate) return false;
    const attemptsUpToDate = l.callAttempts.filter(
      (a) => a.date <= selectedDate,
    ).length;
    return attemptsUpToDate > 0;
  });

  const buckets = ([1, 2, 3, 4, 5] as const).map((b) => ({
    bucket: b,
    label: `${b}. gang`,
    count: openQueueLeads.filter((l) => {
      const att =
        l.queueAttemptBucket ??
        Math.min(
          5,
          l.callAttempts.filter((a) => a.date <= selectedDate).length,
        );
      return Math.min(5, att) === b;
    }).length,
  }));

  // 8) Medarbejderaktivitet on selectedDate (includes BOTH new & older leads!)
  const medarbejdere = SELLERS.filter(
    (s) => filters.medarbejder === 'alle' || filters.medarbejder === s,
  ).map((seller) => {
    const sellerLeads = DEMO_LEADS.filter(
      (l) =>
        l.assignedSeller === seller &&
        matchesDimensions(l, { ...filters, medarbejder: 'alle' }),
    );
    return {
      seller,
      kontaktet: sellerLeads.filter((l) => l.contactedAt === selectedDate).length,
      booket: sellerLeads.filter((l) => l.bookedAt === selectedDate).length,
    };
  });

  // 9) Rejections on selectedDate (includes older leads rejected on selectedDate)
  const rejectedOnDate = DEMO_LEADS.filter(
    (l) => l.rejectedAt === selectedDate && matchesDimensions(l, filters),
  );
  const totalRejections = rejectedOnDate.length;
  const rejectionReasonsSet = Array.from(
    new Set([
      ...DAILY_REJECTION_REASONS,
      ...rejectedOnDate
        .map((r) => r.rejectionReason)
        .filter((r): r is string => Boolean(r)),
    ]),
  );
  const afvisningerRows = rejectionReasonsSet
    .map((reason) => {
      const count = rejectedOnDate.filter(
        (r) => r.rejectionReason === reason,
      ).length;
      return {
        reason,
        count,
        percent: computePercent(count, totalRejections),
      };
    })
    .filter((row) => row.count > 0 || isUnfiltered)
    .sort((a, b) => b.count - a.count);

  // 10) Departments table — NEVER divide filtered bookings by unfiltered capacity (Bug #6 fix!)
  const capacityLimitedByFilters =
    filters.ydelse !== 'alle' ||
    filters.kanal !== 'alle' ||
    filters.medarbejder !== 'alle';

  const visibleDepartments = DEPARTMENTS.filter((dept) => {
    if (filters.afdeling !== 'alle') {
      return dept.id === filters.afdeling;
    }
    return dept.hasData;
  });

  const capMap = DAILY_CAPACITY_BY_DATE[selectedDate] ?? {};

  const deptRows = visibleDepartments.map((dept) => {
    if (!dept.hasData) {
      return {
        id: dept.id,
        name: dept.name,
        color: targets.departmentColors[dept.id] ?? dept.color,
        hasData: false,
        ledigeTider: null,
        booket: null,
        percentBooket: null,
        afvist: null,
      };
    }
    const ledige = capacityLimitedByFilters ? null : (capMap[dept.id] ?? 0);
    const booket = bookedOnDateLeads.filter(
      (l) => l.department === dept.id,
    ).length;
    const afvist = rejectedOnDate.filter(
      (r) => r.department === dept.id,
    ).length;
    return {
      id: dept.id,
      name: dept.name,
      color: targets.departmentColors[dept.id] ?? dept.color,
      hasData: true,
      ledigeTider: ledige,
      booket,
      percentBooket:
        ledige !== null && ledige > 0 ? computePercent(booket, ledige) : null,
      afvist,
    };
  });

  const totalLedige = capacityLimitedByFilters
    ? null
    : deptRows.reduce((sum, r) => sum + (r.ledigeTider ?? 0), 0);
  const totalBooket = deptRows.reduce((sum, r) => sum + (r.booket ?? 0), 0);
  const totalAfvist = deptRows.reduce((sum, r) => sum + (r.afvist ?? 0), 0);

  return {
    selectedDate,
    dateLabel: dayMeta.dateLabel,
    isSelectedToday,
    isMondayWeekendCarryover: dayMeta.isMondayCarryover,
    weekendSummaryText:
      'Mandag kl. 08 samles nye leads fra weekenden; leads kontaktet af Anna eller Natasja i weekenden vises som kontaktet.',
    noDataDepartment: null,
    nyeLeads: {
      total: totalNewLeadsCount,
      selvhenvendelser,
      manuelt,
      onlineBooking,
    },
    kontaktet: {
      count: contactedCount,
      totalLeads: totalNewLeadsCount,
      contactRatePercent,
      target: dailyContactTarget,
      performancePercent: contactPerf.percent,
      status: contactPerf.status,
      goalReached: contactPerf.goalReached,
      weekendCount,
    },
    opkaldsforsog: {
      calls: callsOnDate.length,
    },
    bookedeForundersogelser: {
      count: bookedCount,
      fromNewLeads,
      fromOlderLeads,
      target: dailyBookedTarget,
      performancePercent: bookedPerf.percent,
      status: bookedPerf.status,
      goalReached: bookedPerf.goalReached,
    },
    fiveDaySeries,
    leadStatusBreakdown,
    ringerunde: {
      buckets,
      total: openQueueLeads.length,
      newLeadsNeedingAttention,
    },
    medarbejdere,
    afvisninger: {
      rows: afvisningerRows,
      total: totalRejections,
    },
    afdelinger: {
      rows: deptRows,
      totalLedige,
      totalBooket,
      totalPercentBooket:
        totalLedige !== null && totalLedige > 0
          ? computePercent(totalBooket, totalLedige)
          : null,
      totalAfvist,
      capacityLimitedByFilters,
    },
  };
}

export interface MonthlyComputedMetrics {
  month: string;
  monthLabel: string;
  noDataDepartment: DepartmentId | null;
  totalTarget: number;
  totalBooked: number;
  totalPercent: number | null;
  totalStatus: PerformanceStatus | null;
  totalGoalReached: boolean;
  hasApplicableTargetForSamlet: boolean;
  serviceCards: {
    id: ServiceId;
    label: string;
    booked: number;
    target: number | null;
    percent: number | null;
    status: PerformanceStatus | null;
    goalReached: boolean;
  }[];
  stackedBars: {
    id: ServiceId;
    label: string;
    target: number | null;
    booked: number;
    percent: number | null;
    status: PerformanceStatus | null;
    goalReached: boolean;
    segments: {
      deptId: DepartmentId;
      deptName: string;
      color: string;
      count: number;
    }[];
  }[];
  activeDepartmentsLegend: {
    id: DepartmentId;
    name: string;
    color: string;
  }[];
  medarbejdere: {
    seller: SellerName;
    booked: number;
  }[];
  channels: {
    id: ChannelId;
    label: string;
    color: string;
    count: number;
    percent: number;
  }[];
  capacity: {
    rows: {
      id: DepartmentId;
      name: string;
      color: string;
      hasData: boolean;
      tiderIAlt: number | null;
      booket: number | null;
      resterende: number | null;
      belaegningPercent: number | null;
    }[];
    totalTiderIAlt: number | null;
    totalBooket: number;
    totalResterende: number | null;
    totalBelaegningPercent: number | null;
    capacityLimitedByFilters: boolean;
  };
  monthlyRejections: {
    rows: { reason: string; count: number; percent: number }[];
    classifiedTotal: number;
    unclassifiedCount: number;
    total: number;
  };
}

export function computeMonthlyMetrics(
  filters: FilterState,
  targets: TargetConfig,
  localRejectionDept: DepartmentId | 'alle' = 'alle',
): MonthlyComputedMetrics {
  const monthKey = MONTHLY_SNAPSHOTS[filters.maaned]
    ? filters.maaned
    : '2026-11';
  const snapshot = MONTHLY_SNAPSHOTS[monthKey];
  const monthTargets = getMonthTargets(targets, monthKey);

  const noDataDept = isNoDataDepartmentSelected(filters.afdeling)
    ? (filters.afdeling as DepartmentId)
    : null;

  const filteredBookings = snapshot.bookings.filter((b) =>
    matchesDimensions(b, filters),
  );

  const hasUnsupportedBreakdown =
    filters.kanal !== 'alle' || filters.medarbejder !== 'alle';

  const serviceTargetSum =
    monthTargets.monthlyByService.linse +
    monthTargets.monthlyByService.ojenlag +
    monthTargets.monthlyByService.ojenlaege;

  let samletTarget: number | null = null;
  let samletRule: ThresholdRule = targets.defaultThresholds;

  if (!hasUnsupportedBreakdown) {
    if (filters.afdeling === 'alle' && filters.ydelse === 'alle') {
      samletTarget = serviceTargetSum;
    } else if (filters.afdeling === 'alle' && filters.ydelse !== 'alle') {
      samletTarget = monthTargets.monthlyByService[filters.ydelse];
      samletRule = targets.serviceThresholds[filters.ydelse];
    } else if (filters.afdeling !== 'alle' && filters.ydelse === 'alle') {
      samletTarget = monthTargets.monthlyByDepartment[filters.afdeling];
      samletRule = targets.departmentThresholds[filters.afdeling];
    }
  }

  const totalBooked = filteredBookings.length;
  const samletPerf = computePerformanceStatus(
    totalBooked,
    samletTarget,
    samletRule,
  );

  const serviceCards = SERVICES.map((svc) => {
    const booked = filteredBookings.filter((b) => b.service === svc.id).length;
    const targetAvailable =
      !hasUnsupportedBreakdown && filters.afdeling === 'alle';
    const svcTarget = targetAvailable
      ? monthTargets.monthlyByService[svc.id]
      : null;
    const perf = computePerformanceStatus(
      booked,
      svcTarget,
      targets.serviceThresholds[svc.id],
    );
    return {
      id: svc.id,
      label: svc.label,
      booked,
      target: svcTarget,
      percent: perf.percent,
      status: perf.status,
      goalReached: perf.goalReached,
    };
  });

  const activeDataDepts = DEPARTMENTS.filter((d) => d.hasData);

  const stackedBars = SERVICES.map((svc) => {
    const svcBookings = filteredBookings.filter((b) => b.service === svc.id);
    const booked = svcBookings.length;
    const targetAvailable =
      !hasUnsupportedBreakdown && filters.afdeling === 'alle';
    const svcTarget = targetAvailable
      ? monthTargets.monthlyByService[svc.id]
      : null;
    const perf = computePerformanceStatus(
      booked,
      svcTarget,
      targets.serviceThresholds[svc.id],
    );

    const segments = activeDataDepts
      .map((dept) => ({
        deptId: dept.id,
        deptName: dept.shortName,
        color: targets.departmentColors[dept.id] ?? dept.color,
        count: svcBookings.filter((b) => b.department === dept.id).length,
      }))
      .filter((seg) => seg.count > 0);

    return {
      id: svc.id,
      label: svc.label,
      target: svcTarget,
      booked,
      percent: perf.percent,
      status: perf.status,
      goalReached: perf.goalReached,
      segments,
    };
  });

  const medarbejdere = SELLERS.filter(
    (s) => filters.medarbejder === 'alle' || filters.medarbejder === s,
  ).map((seller) => ({
    seller,
    booked: filteredBookings.filter((b) => b.seller === seller).length,
  }));

  const channels = CHANNELS.map((ch) => {
    const count = filteredBookings.filter((b) => b.channel === ch.id).length;
    return {
      id: ch.id,
      label: ch.label,
      color: ch.color,
      count,
      percent: computePercent(count, totalBooked),
    };
  });

  // Capacity (Bug #6 fix: never divide filtered bookings by unfiltered department capacity)
  const capacityLimitedByFilters =
    filters.ydelse !== 'alle' ||
    filters.kanal !== 'alle' ||
    filters.medarbejder !== 'alle';

  const visibleCapDepts = DEPARTMENTS.filter((d) => {
    if (filters.afdeling !== 'alle') return d.id === filters.afdeling;
    return d.hasData;
  });

  const capRows = visibleCapDepts.map((dept) => {
    if (!dept.hasData) {
      return {
        id: dept.id,
        name: dept.name,
        color: targets.departmentColors[dept.id] ?? dept.color,
        hasData: false,
        tiderIAlt: null,
        booket: null,
        resterende: null,
        belaegningPercent: null,
      };
    }
    const offered = snapshot.capacityByDepartment[dept.id] ?? 0;
    const booket = filteredBookings.filter(
      (b) => b.department === dept.id,
    ).length;

    if (capacityLimitedByFilters) {
      return {
        id: dept.id,
        name: dept.name,
        color: targets.departmentColors[dept.id] ?? dept.color,
        hasData: true,
        tiderIAlt: null,
        booket,
        resterende: null,
        belaegningPercent: null,
      };
    }

    return {
      id: dept.id,
      name: dept.name,
      color: targets.departmentColors[dept.id] ?? dept.color,
      hasData: true,
      tiderIAlt: offered,
      booket,
      resterende: Math.max(0, offered - booket),
      belaegningPercent: computePercent(booket, offered),
    };
  });

  const totalTiderIAlt = capacityLimitedByFilters
    ? null
    : capRows.reduce((s, r) => s + (r.tiderIAlt ?? 0), 0);
  const totalCapBooket = capRows.reduce((s, r) => s + (r.booket ?? 0), 0);
  const totalResterende =
    totalTiderIAlt !== null ? Math.max(0, totalTiderIAlt - totalCapBooket) : null;
  const totalBelaegningPercent =
    totalTiderIAlt !== null && totalTiderIAlt > 0
      ? computePercent(totalCapBooket, totalTiderIAlt)
      : null;

  const effectiveRejDept =
    filters.afdeling !== 'alle' ? filters.afdeling : localRejectionDept;

  const filteredRej = snapshot.rejections.filter((r) => {
    if (effectiveRejDept !== 'alle' && r.department !== effectiveRejDept) {
      return false;
    }
    if (filters.ydelse !== 'alle' && r.service !== filters.ydelse) return false;
    if (filters.kanal !== 'alle' && r.channel !== filters.kanal) return false;
    if (filters.medarbejder !== 'alle' && r.seller !== filters.medarbejder) {
      return false;
    }
    return true;
  });

  const totalRej = filteredRej.length;
  const unclassifiedCount = filteredRej.filter((r) => r.isUnclassified).length;
  const classifiedOnly = filteredRej.filter((r) => !r.isUnclassified);

  const rejReasons = Array.from(
    new Set([
      ...MONTHLY_REJECTION_REASONS,
      ...classifiedOnly.map((r) => r.reason),
    ]),
  );

  const rejRows = rejReasons
    .map((reason) => {
      const count = classifiedOnly.filter((r) => r.reason === reason).length;
      return {
        reason,
        count,
        percent: computePercent(count, totalRej),
      };
    })
    .filter(
      (r) =>
        r.count > 0 || (effectiveRejDept === 'alle' && isDefaultScope(filters)),
    )
    .sort((a, b) => b.count - a.count);

  return {
    month: monthKey,
    monthLabel: snapshot.monthLabel,
    noDataDepartment: noDataDept,
    totalTarget: serviceTargetSum,
    totalBooked,
    totalPercent: samletPerf.percent,
    totalStatus: samletPerf.status,
    totalGoalReached: samletPerf.goalReached,
    hasApplicableTargetForSamlet: samletTarget !== null,
    serviceCards,
    stackedBars,
    activeDepartmentsLegend: activeDataDepts.map((d) => ({
      id: d.id,
      name: d.shortName,
      color: targets.departmentColors[d.id] ?? d.color,
    })),
    medarbejdere,
    channels,
    capacity: {
      rows: capRows,
      totalTiderIAlt,
      totalBooket: totalCapBooket,
      totalResterende,
      totalBelaegningPercent,
      capacityLimitedByFilters,
    },
    monthlyRejections: {
      rows: rejRows,
      classifiedTotal: classifiedOnly.length,
      unclassifiedCount,
      total: totalRej,
    },
  };
}

// ---------- HEATMAP FROM DATED CONTACT EVENTS (Bug #5 fix) ----------

export function computeHeatmapData(
  periodType: HeatmapPeriodType,
  weekOrDateValue: string,
  filters: FilterState,
  customRange?: { start: string; end: string },
): {
  matrix: HeatmapMatrix;
  maxValue: number;
  totalContacts: number;
  bestDayName: string;
  bestSlot: string;
  noDataDepartment: DepartmentId | null;
} {
  const daysMeta: {
    key: 'man' | 'tir' | 'ons' | 'tor' | 'fre' | 'lor' | 'son';
    label: string;
  }[] = [
    { key: 'man', label: 'Man' },
    { key: 'tir', label: 'Tir' },
    { key: 'ons', label: 'Ons' },
    { key: 'tor', label: 'Tor' },
    { key: 'fre', label: 'Fre' },
    { key: 'lor', label: 'Lør' },
    { key: 'son', label: 'Søn' },
  ];

  if (isNoDataDepartmentSelected(filters.afdeling)) {
    return {
      matrix: {
        periodId: periodType,
        periodLabel: 'Ingen data',
        slots: TIME_SLOTS,
        days: daysMeta.map((d) => ({ ...d, values: TIME_SLOTS.map(() => 0) })),
      },
      maxValue: 0,
      totalContacts: 0,
      bestDayName: '—',
      bestSlot: '—',
      noDataDepartment: filters.afdeling as DepartmentId,
    };
  }

  let startDate = '2026-11-02';
  let endDate = '2026-11-08';
  let periodLabel = 'Uge 45 (2.–8. nov 2026)';
  let activeDays = daysMeta;

  if (periodType === 'dag') {
    const targetDay =
      weekOrDateValue && weekOrDateValue.startsWith('2026-')
        ? weekOrDateValue
        : '2026-11-06';
    startDate = targetDay;
    endDate = targetDay;
    periodLabel = DAY_INFO_LABELS[targetDay]?.dateLabel ?? targetDay;
    const dayKeyMap: Record<string, (typeof daysMeta)[number]> = {
      '2026-11-02': { key: 'man', label: 'Man' },
      '2026-11-03': { key: 'tir', label: 'Tir' },
      '2026-11-04': { key: 'ons', label: 'Ons' },
      '2026-11-05': { key: 'tor', label: 'Tor' },
      '2026-11-06': { key: 'fre', label: 'Fre' },
    };
    activeDays = [dayKeyMap[targetDay] ?? { key: 'fre', label: 'Fre' }];
  } else if (periodType === 'uge') {
    if (weekOrDateValue === 'uge-44') {
      startDate = '2026-10-26';
      endDate = '2026-11-01';
      periodLabel = 'Uge 44 (26. okt – 1. nov 2026)';
    } else {
      startDate = '2026-11-02';
      endDate = '2026-11-08';
      periodLabel = 'Uge 45 (2.–8. nov 2026)';
    }
  } else if (periodType === 'maaned') {
    if (filters.maaned === '2026-10' || weekOrDateValue === '2026-10') {
      startDate = '2026-10-01';
      endDate = '2026-10-31';
      periodLabel = 'Oktober 2026';
    } else {
      startDate = '2026-11-01';
      endDate = '2026-11-30';
      periodLabel = 'November 2026';
    }
  } else if (periodType === 'valgfri') {
    const s = customRange?.start ?? '2026-11-02';
    const e = customRange?.end ?? '2026-11-06';
    startDate = s <= e ? s : e;
    endDate = s <= e ? e : s;
    periodLabel = `${startDate} – ${endDate}`;
  }

  const matchingEvents = CONTACT_EVENTS.filter((ev) => {
    if (ev.date < startDate || ev.date > endDate) return false;
    return matchesDimensions(ev, filters);
  });

  const days = activeDays.map((d) => {
    const values = TIME_SLOTS.map(
      (slot) =>
        matchingEvents.filter(
          (ev) => ev.dayKey === d.key && ev.timeSlot === slot,
        ).length,
    );
    return {
      key: d.key,
      label: d.label,
      values,
    };
  });

  let maxValue = 0;
  let bestDayKey = activeDays[0]?.key ?? 'tor';
  let bestSlot: TimeSlot = '10–12';
  let totalContacts = 0;

  days.forEach((d) => {
    d.values.forEach((val, idx) => {
      totalContacts += val;
      if (val > maxValue) {
        maxValue = val;
        bestDayKey = d.key;
        bestSlot = TIME_SLOTS[idx];
      }
    });
  });

  return {
    matrix: {
      periodId: periodType,
      periodLabel,
      slots: TIME_SLOTS,
      days,
    },
    maxValue,
    totalContacts,
    bestDayName: maxValue > 0 ? (FULL_DAY_NAMES[bestDayKey] ?? bestDayKey) : '—',
    bestSlot: maxValue > 0 ? bestSlot : '—',
    noDataDepartment: null,
  };
}

// ---------- ANALYSE: KONVERTERINGER & RESPONSTIDER ----------

function computeCalendarMinutes(startTs: string, endTs: string): number {
  const s = new Date(`${startTs}Z`).getTime();
  const e = new Date(`${endTs}Z`).getTime();
  return Math.max(0, Math.round((e - s) / 60000));
}

function computeWorkingMinutes(startTs: string, endTs: string): number {
  // Working hours: Mon–Fri 08:00–18:00 (10h = 600 min/day)
  let cur = new Date(`${startTs}Z`).getTime();
  const end = new Date(`${endTs}Z`).getTime();
  if (end <= cur) return 0;

  let workingMins = 0;
  const stepMs = 15 * 60000;
  while (cur < end) {
    const dt = new Date(cur);
    const dow = dt.getUTCDay(); // 0=Sun, 6=Sat
    const hr = dt.getUTCHours();
    if (dow >= 1 && dow <= 5 && hr >= 8 && hr < 18) {
      workingMins += 15;
    }
    cur += stepMs;
  }
  return workingMins;
}

export function formatDurationDa(minutes: number | null): string {
  if (minutes === null) return 'Ikke tilgængelig';
  if (minutes < 60) return `${minutes} min.`;
  const hours = minutes / 60;
  return `${hours.toFixed(1).replace('.', ',')} timer`;
}

export interface AnalyseConversionsResult {
  cohortLabel: string;
  cutoffLabel: string;
  noDataDepartment: DepartmentId | null;
  stages: {
    id: string;
    label: string;
    count: number;
    unavailableReason?: string;
  }[];
  rates: {
    id: string;
    label: string;
    percent: number | null;
    numerator: number;
    denominator: number;
    unavailableReason?: string;
  }[];
  responseTimes: {
    firstAttempt: {
      sampleSize: number;
      excludedNoAttempt: number;
      avgWorkingMinutes: number | null;
      avgCalendarMinutes: number | null;
    };
    achievedContact: {
      sampleSize: number;
      excludedNotContacted: number;
      avgWorkingMinutes: number | null;
      avgCalendarMinutes: number | null;
    };
  };
}

export function computeAnalyseConversions(
  filters: FilterState,
): AnalyseConversionsResult {
  const monthKey = filters.maaned === '2026-10' ? '2026-10' : '2026-11';
  const cohortLabel =
    monthKey === '2026-10'
      ? 'Oktober 2026 (afsluttet oprettelseskohorte)'
      : 'November 2026 (oprettet 1.–6. nov)';
  const cutoffLabel = 'Observation pr. 6. november 2026';

  if (isNoDataDepartmentSelected(filters.afdeling)) {
    return {
      cohortLabel,
      cutoffLabel,
      noDataDepartment: filters.afdeling as DepartmentId,
      stages: [],
      rates: [],
      responseTimes: {
        firstAttempt: {
          sampleSize: 0,
          excludedNoAttempt: 0,
          avgWorkingMinutes: null,
          avgCalendarMinutes: null,
        },
        achievedContact: {
          sampleSize: 0,
          excludedNotContacted: 0,
          avgWorkingMinutes: null,
          avgCalendarMinutes: null,
        },
      },
    };
  }

  const cohortLeads = DEMO_LEADS.filter(
    (l) => l.createdAt.startsWith(monthKey) && matchesDimensions(l, filters),
  );

  const nyeCount = cohortLeads.length;
  const contactedLeads = cohortLeads.filter((l) => l.contactedAt !== null);
  const bookedFuLeads = cohortLeads.filter((l) => l.bookedAt !== null);
  const heldFuLeads = cohortLeads.filter((l) => l.heldAt !== null);
  const opBookedLeads = cohortLeads.filter((l) => l.operationBookedAt !== null);

  const isImmatureNovember = monthKey === '2026-11';

  const stages = [
    { id: 'nye', label: 'Nye leads', count: nyeCount },
    { id: 'kontaktet', label: 'Kontaktede leads', count: contactedLeads.length },
    {
      id: 'booket_fu',
      label: 'Bookede forundersøgelser',
      count: bookedFuLeads.length,
    },
    {
      id: 'afholdt_fu',
      label: 'Afholdte forundersøgelser',
      count: heldFuLeads.length,
    },
    {
      id: 'booket_op',
      label: 'Bookede operationer',
      count: opBookedLeads.length,
      unavailableReason: isImmatureNovember
        ? 'Opfølgningsvindue pr. 6. nov er for kort til endelig operationsrate'
        : undefined,
    },
  ];

  const rates = [
    {
      id: 'lead_to_fu',
      label: 'Lead → booket forundersøgelse',
      percent:
        nyeCount > 0 ? computePercent(bookedFuLeads.length, nyeCount) : null,
      numerator: bookedFuLeads.length,
      denominator: nyeCount,
      unavailableReason: nyeCount === 0 ? 'Ingen leads i valgte filtre' : undefined,
    },
    {
      id: 'contact_to_fu',
      label: 'Kontaktet → booket forundersøgelse',
      percent:
        contactedLeads.length > 0
          ? computePercent(bookedFuLeads.length, contactedLeads.length)
          : null,
      numerator: bookedFuLeads.length,
      denominator: contactedLeads.length,
      unavailableReason:
        contactedLeads.length === 0
          ? 'Ingen kontaktede leads i valgte filtre'
          : undefined,
    },
    {
      id: 'held_fu_to_op',
      label: 'Afholdt forundersøgelse → booket operation',
      percent:
        !isImmatureNovember && heldFuLeads.length > 0
          ? computePercent(opBookedLeads.length, heldFuLeads.length)
          : null,
      numerator: opBookedLeads.length,
      denominator: heldFuLeads.length,
      unavailableReason: isImmatureNovember
        ? 'Ikke moden endnu (observation pr. 6. nov 2026)'
        : heldFuLeads.length === 0
          ? 'Ingen afholdte forundersøgelser i valgte filtre'
          : undefined,
    },
  ];

  // Response time 1: created -> first call attempt
  const attemptDurationsCal: number[] = [];
  const attemptDurationsWork: number[] = [];
  let excludedNoAttempt = 0;

  cohortLeads.forEach((l) => {
    if (l.callAttempts.length === 0) {
      excludedNoAttempt += 1;
      return;
    }
    const sorted = [...l.callAttempts].sort((a, b) =>
      a.timestamp.localeCompare(b.timestamp),
    );
    const firstTs = sorted[0].timestamp;
    attemptDurationsCal.push(computeCalendarMinutes(l.createdTimestamp, firstTs));
    attemptDurationsWork.push(computeWorkingMinutes(l.createdTimestamp, firstTs));
  });

  // Response time 2: created -> achieved contact
  const contactDurationsCal: number[] = [];
  const contactDurationsWork: number[] = [];
  let excludedNotContacted = 0;

  cohortLeads.forEach((l) => {
    if (!l.contactedTimestamp) {
      excludedNotContacted += 1;
      return;
    }
    contactDurationsCal.push(
      computeCalendarMinutes(l.createdTimestamp, l.contactedTimestamp),
    );
    contactDurationsWork.push(
      computeWorkingMinutes(l.createdTimestamp, l.contactedTimestamp),
    );
  });

  const avg = (arr: number[]) =>
    arr.length > 0
      ? Math.round(arr.reduce((s, v) => s + v, 0) / arr.length)
      : null;

  return {
    cohortLabel,
    cutoffLabel,
    noDataDepartment: null,
    stages,
    rates,
    responseTimes: {
      firstAttempt: {
        sampleSize: attemptDurationsCal.length,
        excludedNoAttempt,
        avgWorkingMinutes: avg(attemptDurationsWork),
        avgCalendarMinutes: avg(attemptDurationsCal),
      },
      achievedContact: {
        sampleSize: contactDurationsCal.length,
        excludedNotContacted,
        avgWorkingMinutes: avg(contactDurationsWork),
        avgCalendarMinutes: avg(contactDurationsCal),
      },
    },
  };
}

// ---------- ANALYSE: SAMMENLIGNINGER (Time series + weighted rate) ----------

export interface ComparisonPoint {
  key: string;
  label: string;
  value: number;
  numerator?: number;
  denominator?: number;
}

export function computeAnalyseComparisons(
  filters: FilterState,
  metric: ComparisonMetric,
  aggregation: ComparisonAggregation,
): {
  points: ComparisonPoint[];
  overallSummaryValue: number;
  isRate: boolean;
  noDataDepartment: DepartmentId | null;
} {
  const isRate = metric === 'bookingrate';

  if (isNoDataDepartmentSelected(filters.afdeling)) {
    return {
      points: [],
      overallSummaryValue: 0,
      isRate,
      noDataDepartment: filters.afdeling as DepartmentId,
    };
  }

  const matchingLeads = DEMO_LEADS.filter((l) => matchesDimensions(l, filters));

  const bucketDefs: { key: string; label: string; match: (d: string) => boolean }[] =
    aggregation === 'dag'
      ? WEEKDAY_WINDOW_DAYS.map((d) => ({
          key: d,
          label: `${DAY_INFO_LABELS[d].shortLabel} ${d.slice(8)}.${d.slice(5, 7)}`,
          match: (dateStr: string) => dateStr === d,
        }))
      : aggregation === 'uge'
        ? [
            {
              key: 'uge-40',
              label: 'Uge 40',
              match: (d) => d >= '2026-10-01' && d <= '2026-10-04',
            },
            {
              key: 'uge-41',
              label: 'Uge 41',
              match: (d) => d >= '2026-10-05' && d <= '2026-10-11',
            },
            {
              key: 'uge-42',
              label: 'Uge 42',
              match: (d) => d >= '2026-10-12' && d <= '2026-10-18',
            },
            {
              key: 'uge-43',
              label: 'Uge 43',
              match: (d) => d >= '2026-10-19' && d <= '2026-10-25',
            },
            {
              key: 'uge-44',
              label: 'Uge 44',
              match: (d) => d >= '2026-10-26' && d <= '2026-11-01',
            },
            {
              key: 'uge-45',
              label: 'Uge 45 (til 6. nov)',
              match: (d) => d >= '2026-11-02' && d <= '2026-11-06',
            },
          ]
        : [
            {
              key: '2026-10',
              label: 'Oktober 2026',
              match: (d) => d.startsWith('2026-10'),
            },
            {
              key: '2026-11',
              label: 'November 2026 (1.–6. nov)',
              match: (d) => d.startsWith('2026-11'),
            },
          ];

  let totalNum = 0;
  let totalDen = 0;
  let totalCount = 0;

  const points: ComparisonPoint[] = bucketDefs.map((b) => {
    const newLeadsCount = matchingLeads.filter((l) => b.match(l.createdAt)).length;
    const contactedCount = matchingLeads.filter(
      (l) => l.contactedAt !== null && b.match(l.contactedAt),
    ).length;
    const bookedCount = matchingLeads.filter(
      (l) => l.bookedAt !== null && b.match(l.bookedAt),
    ).length;

    if (metric === 'nye_leads') {
      totalCount += newLeadsCount;
      return { key: b.key, label: b.label, value: newLeadsCount };
    }
    if (metric === 'kontaktede_leads') {
      totalCount += contactedCount;
      return { key: b.key, label: b.label, value: contactedCount };
    }
    if (metric === 'bookede_forundersogelser') {
      totalCount += bookedCount;
      return { key: b.key, label: b.label, value: bookedCount };
    }
    // Weighted bookingrate = booked / new leads in period (cohort booked from leads created in period)
    const cohortLeads = matchingLeads.filter((l) => b.match(l.createdAt));
    const cohortBooked = cohortLeads.filter((l) => l.bookedAt !== null).length;
    totalNum += cohortBooked;
    totalDen += cohortLeads.length;
    return {
      key: b.key,
      label: b.label,
      value: computePercent(cohortBooked, cohortLeads.length),
      numerator: cohortBooked,
      denominator: cohortLeads.length,
    };
  });

  // Always weight rate across total numerator / total denominator (never unweighted mean of daily rates!)
  const overallSummaryValue = isRate
    ? computePercent(totalNum, totalDen)
    : totalCount;

  return {
    points,
    overallSummaryValue,
    isRate,
    noDataDepartment: null,
  };
}

// ---------- ANALYSE: KANALER ----------

export interface ChannelCohortRow {
  id: ChannelId;
  label: string;
  color: string;
  leads: number;
  contacted: number;
  booked: number;
  bookingRatePercent: number | null;
}

export function computeAnalyseChannels(filters: FilterState): {
  monthLabel: string;
  rows: ChannelCohortRow[];
  totalLeads: number;
  totalContacted: number;
  totalBooked: number;
  totalRatePercent: number | null;
  noDataDepartment: DepartmentId | null;
} {
  const monthKey = filters.maaned === '2026-10' ? '2026-10' : '2026-11';
  const monthLabel =
    monthKey === '2026-10' ? 'oktober 2026' : 'november 2026 (1.–6. nov)';

  if (isNoDataDepartmentSelected(filters.afdeling)) {
    return {
      monthLabel,
      rows: [],
      totalLeads: 0,
      totalContacted: 0,
      totalBooked: 0,
      totalRatePercent: null,
      noDataDepartment: filters.afdeling as DepartmentId,
    };
  }

  const cohortLeads = DEMO_LEADS.filter(
    (l) => l.createdAt.startsWith(monthKey) && matchesDimensions(l, filters),
  );

  const visibleChannels =
    filters.kanal !== 'alle'
      ? CHANNELS.filter((c) => c.id === filters.kanal)
      : CHANNELS;

  const rows: ChannelCohortRow[] = visibleChannels.map((ch) => {
    const chLeads = cohortLeads.filter((l) => l.channel === ch.id);
    const contacted = chLeads.filter((l) => l.contactedAt !== null).length;
    const booked = chLeads.filter((l) => l.bookedAt !== null).length;
    return {
      id: ch.id,
      label: ch.label,
      color: ch.color,
      leads: chLeads.length,
      contacted,
      booked,
      bookingRatePercent:
        chLeads.length > 0 ? computePercent(booked, chLeads.length) : null,
    };
  });

  const totalLeads = rows.reduce((s, r) => s + r.leads, 0);
  const totalContacted = rows.reduce((s, r) => s + r.contacted, 0);
  const totalBooked = rows.reduce((s, r) => s + r.booked, 0);

  return {
    monthLabel,
    rows,
    totalLeads,
    totalContacted,
    totalBooked,
    totalRatePercent:
      totalLeads > 0 ? computePercent(totalBooked, totalLeads) : null,
    noDataDepartment: null,
  };
}

// ---------- TELEFONI · I DAG ----------

export function computeTelephonySnapshot(filters: FilterState): {
  snapshotTimeLabel: string;
  inbound: number;
  outbound: number;
  missed: number;
  inQueue: number;
  byDepartment: {
    id: DepartmentId;
    name: string;
    color: string;
    inbound: number;
    outbound: number;
    missed: number;
    inQueue: number;
  }[];
  hasUnsupportedFilters: boolean;
  noDataDepartment: DepartmentId | null;
} {
  if (isNoDataDepartmentSelected(filters.afdeling)) {
    return {
      snapshotTimeLabel: TELEPHONY_TODAY_SNAPSHOT.snapshotTimeLabel,
      inbound: 0,
      outbound: 0,
      missed: 0,
      inQueue: 0,
      byDepartment: [],
      hasUnsupportedFilters: false,
      noDataDepartment: filters.afdeling as DepartmentId,
    };
  }

  const hasUnsupportedFilters =
    filters.ydelse !== 'alle' ||
    filters.kanal !== 'alle' ||
    filters.medarbejder !== 'alle';

  const matchingRows = TELEPHONY_TODAY_SNAPSHOT.byDepartment.filter(
    (r) => filters.afdeling === 'alle' || r.department === filters.afdeling,
  );

  return {
    snapshotTimeLabel: TELEPHONY_TODAY_SNAPSHOT.snapshotTimeLabel,
    inbound: matchingRows.reduce((s, r) => s + r.inbound, 0),
    outbound: matchingRows.reduce((s, r) => s + r.outbound, 0),
    missed: matchingRows.reduce((s, r) => s + r.missed, 0),
    inQueue: matchingRows.reduce((s, r) => s + r.inQueue, 0),
    byDepartment: matchingRows.map((r) => ({
      id: r.department,
      name: DEPARTMENT_MAP[r.department].name,
      color: DEPARTMENT_MAP[r.department].color,
      inbound: r.inbound,
      outbound: r.outbound,
      missed: r.missed,
      inQueue: r.inQueue,
    })),
    hasUnsupportedFilters,
    noDataDepartment: null,
  };
}

export function getDepartmentTargetSumWarning(
  targets: TargetConfig,
  month: string = '2026-11',
): {
  overallTarget: number;
  departmentSum: number;
  mismatch: boolean;
} {
  const mTargets = getMonthTargets(targets, month);
  const overallTarget =
    mTargets.monthlyByService.linse +
    mTargets.monthlyByService.ojenlag +
    mTargets.monthlyByService.ojenlaege;

  const departmentSum = DEPARTMENTS.reduce((sum, d) => {
    const val = mTargets.monthlyByDepartment[d.id];
    return sum + (val ?? 0);
  }, 0);

  return {
    overallTarget,
    departmentSum,
    mismatch: overallTarget !== departmentSum,
  };
}

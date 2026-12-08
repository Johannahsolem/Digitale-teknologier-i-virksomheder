import { useCallback, useState } from 'react';
import {
  CHANNEL_MAP,
  DEPARTMENT_MAP,
  SERVICE_MAP,
} from '../data/referenceConfig';
import type {
  FilterState,
  ImprovementCategory,
  ImprovementFocusArea,
  ImprovementPoint,
  ImprovementPriority,
  ImprovementReport,
  TargetConfig,
} from '../types/dashboard';
import {
  computeAnalyseChannels,
  computeAnalyseConversions,
  computeDailyMetrics,
  computeHeatmapData,
  computeMonthlyMetrics,
  computeTelephonySnapshot,
  formatDurationDa,
  isDefaultScope,
} from './calculations';

export const GAI_REPORTS_STORAGE_KEY = 'olcea-gai-improvement-reports-v1';

export const FOCUS_AREA_OPTIONS: {
  id: ImprovementFocusArea;
  label: string;
  description: string;
}[] = [
  {
    id: 'samlet',
    label: 'Samlet drift',
    description:
      'Tværgående vurdering af dagstal, månedsmål, konverteringer, kanaler og telefoni',
  },
  {
    id: 'dagsoverblik',
    label: 'Dagsoverblik & ringerunde',
    description:
      'Fokus på nye leads, kontaktgrad, ringerundekø og daglige afvisninger',
  },
  {
    id: 'maanedsoverblik',
    label: 'Månedsmål & kapacitet',
    description:
      'Fokus på målopfyldelse pr. ydelse og afdeling samt belægningsprocent',
  },
  {
    id: 'konverteringer',
    label: 'Konverteringer & responstid',
    description:
      'Fokus på patientrejse, frafald mellem trin samt arbejds- og kalenderresponstid',
  },
  {
    id: 'kanaler_afvisninger',
    label: 'Kanaler & afvisninger',
    description:
      'Fokus på kanalernes bookingrate, kontakttidspunkter, telefoni og afvisningsårsager',
  },
];

export function formatFilterScopeLabel(filters: FilterState): string {
  if (isDefaultScope(filters)) {
    return 'Alle afdelinger, ydelser, kanaler og medarbejdere';
  }
  const parts: string[] = [];
  if (filters.ydelse !== 'alle') {
    parts.push(SERVICE_MAP[filters.ydelse].label);
  }
  if (filters.kanal !== 'alle') {
    parts.push(CHANNEL_MAP[filters.kanal].label);
  }
  if (filters.afdeling !== 'alle') {
    parts.push(DEPARTMENT_MAP[filters.afdeling].name);
  }
  if (filters.medarbejder !== 'alle') {
    parts.push(filters.medarbejder);
  }
  return parts.join(' · ');
}

export function buildGaiMetricsSummary(
  filters: FilterState,
  targets: TargetConfig,
) {
  const daily = computeDailyMetrics(filters, targets);
  const monthly = computeMonthlyMetrics(filters, targets);
  const conversions = computeAnalyseConversions(filters);
  const channels = computeAnalyseChannels(filters);
  const telephony = computeTelephonySnapshot(filters);
  const heatmap = computeHeatmapData('uge', 'uge-45', filters);

  return {
    scope: {
      filterDescription: formatFilterScopeLabel(filters),
      selectedDate: daily.dateLabel,
      selectedMonth: monthly.monthLabel,
    },
    daily: {
      newLeads: daily.nyeLeads,
      contactedNewLeads: {
        count: daily.kontaktet.count,
        totalNewLeads: daily.kontaktet.totalLeads,
        contactRatePercent: daily.kontaktet.contactRatePercent,
        target: daily.kontaktet.target,
        performancePercent: daily.kontaktet.performancePercent,
        status: daily.kontaktet.status,
      },
      callAttempts: daily.opkaldsforsog.calls,
      bookedExaminations: {
        total: daily.bookedeForundersogelser.count,
        fromNewLeads: daily.bookedeForundersogelser.fromNewLeads,
        fromOlderLeads: daily.bookedeForundersogelser.fromOlderLeads,
        target: daily.bookedeForundersogelser.target,
        performancePercent: daily.bookedeForundersogelser.performancePercent,
        status: daily.bookedeForundersogelser.status,
      },
      leadStatusBreakdown: daily.leadStatusBreakdown,
      ringerundeQueue: {
        totalOpen: daily.ringerunde.total,
        buckets: daily.ringerunde.buckets,
        newLeadsNeedingAttention: daily.ringerunde.newLeadsNeedingAttention,
      },
      topRejectionReasonsToday: daily.afvisninger.rows.slice(0, 5),
      departmentsToday: daily.afdelinger.rows.map((d) => ({
        name: d.name,
        availableSlots: d.ledigeTider,
        booked: d.booket,
        percentBooked: d.percentBooket,
        rejected: d.afvist,
      })),
      employeesToday: daily.medarbejdere,
    },
    monthly: {
      monthLabel: monthly.monthLabel,
      totalBooked: monthly.totalBooked,
      totalTarget: monthly.hasApplicableTargetForSamlet
        ? monthly.totalTarget
        : null,
      totalPercent: monthly.totalPercent,
      totalStatus: monthly.totalStatus,
      services: monthly.serviceCards.map((s) => ({
        label: s.label,
        booked: s.booked,
        target: s.target,
        percent: s.percent,
        status: s.status,
      })),
      capacityUtilization: monthly.capacity.rows.map((r) => ({
        department: r.name,
        totalSlots: r.tiderIAlt,
        booked: r.booket,
        remaining: r.resterende,
        utilizationPercent: r.belaegningPercent,
      })),
      monthlyRejectionsTotal: monthly.monthlyRejections.total,
      monthlyRejectionTopReasons: monthly.monthlyRejections.rows.slice(0, 5),
    },
    conversionsAndResponse: {
      cohortLabel: conversions.cohortLabel,
      stages: conversions.stages.map((s) => ({
        label: s.label,
        count: s.count,
        note: s.unavailableReason ?? null,
      })),
      rates: conversions.rates.map((r) => ({
        label: r.label,
        percent: r.percent,
        numerator: r.numerator,
        denominator: r.denominator,
      })),
      avgTimeToFirstAttemptWorking: formatDurationDa(
        conversions.responseTimes.firstAttempt.avgWorkingMinutes,
      ),
      avgTimeToFirstAttemptCalendar: formatDurationDa(
        conversions.responseTimes.firstAttempt.avgCalendarMinutes,
      ),
      avgTimeToAchievedContactWorking: formatDurationDa(
        conversions.responseTimes.achievedContact.avgWorkingMinutes,
      ),
      avgTimeToAchievedContactCalendar: formatDurationDa(
        conversions.responseTimes.achievedContact.avgCalendarMinutes,
      ),
    },
    channelsCohort: channels.rows.map((c) => ({
      channel: c.label,
      leads: c.leads,
      contacted: c.contacted,
      booked: c.booked,
      bookingRatePercent: c.bookingRatePercent,
    })),
    supplementary: {
      bestContactDay: heatmap.bestDayName,
      bestContactSlot: heatmap.bestSlot,
      totalContactsInWeek45: heatmap.totalContacts,
      telephonyToday: {
        inbound: telephony.inbound,
        outbound: telephony.outbound,
        missed: telephony.missed,
        inQueue: telephony.inQueue,
        byDepartment: telephony.byDepartment.map((d) => ({
          name: d.name,
          inbound: d.inbound,
          outbound: d.outbound,
          missed: d.missed,
          inQueue: d.inQueue,
        })),
      },
    },
  };
}

const VALID_CATEGORIES = new Set<ImprovementCategory>([
  'Responstid',
  'Ringerunde',
  'Målopfyldelse',
  'Kapacitet',
  'Afvisningsårsager',
  'Kanaler',
  'Telefoni',
]);

const VALID_PRIORITIES = new Set<ImprovementPriority>(['Høj', 'Middel', 'Lav']);

export function normalizeImprovementCategory(raw: string): ImprovementCategory {
  if (VALID_CATEGORIES.has(raw as ImprovementCategory)) {
    return raw as ImprovementCategory;
  }
  return 'Målopfyldelse';
}

export function normalizeImprovementPriority(raw: string): ImprovementPriority {
  if (VALID_PRIORITIES.has(raw as ImprovementPriority)) {
    return raw as ImprovementPriority;
  }
  return 'Middel';
}

export function loadImprovementReports(): ImprovementReport[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GAI_REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ImprovementReport[]) : [];
  } catch {
    return [];
  }
}

export function saveImprovementReports(reports: ImprovementReport[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GAI_REPORTS_STORAGE_KEY,
      JSON.stringify(reports),
    );
  } catch {
    // Ignore restricted storage errors gracefully
  }
}

export function useImprovementReports(): [
  ImprovementReport[],
  (updater: (prev: ImprovementReport[]) => ImprovementReport[]) => void,
] {
  const [reports, setReports] = useState<ImprovementReport[]>(() =>
    loadImprovementReports(),
  );

  const updateReports = useCallback(
    (updater: (prev: ImprovementReport[]) => ImprovementReport[]) => {
      setReports((prev) => {
        const next = updater(prev);
        saveImprovementReports(next);
        return next;
      });
    },
    [],
  );

  return [reports, updateReports];
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildImprovementReportCsvContent(
  report: ImprovementReport,
): { filename: string; csvContent: string } {
  const focusLabel =
    FOCUS_AREA_OPTIONS.find((f) => f.id === report.focusArea)?.label ??
    report.focusArea;

  const rows: string[][] = [
    ['OLCEA Dashboard · GAI Forbedringsrapport (fiktive demotal)'],
    ['Rapporttitel', report.title],
    ['Oprettet', report.createdAt],
    ['Fokusområde', focusLabel],
    ['Afgrænsning', report.scopeLabel],
    ['Periode', `${report.dateLabel} / ${report.monthLabel}`],
    ['Status', report.withdrawnAt ? `Tilbagetrukket (${report.withdrawnAt})` : 'Aktiv'],
    ...(report.withdrawalReason
      ? [['Begrundelse for tilbagetrækning', report.withdrawalReason]]
      : []),
    ['Resumé', report.executiveSummary],
    [],
    [
      'Prioritet',
      'Kategori',
      'Forbedringspunkt',
      'Observation',
      'Anbefalet handling',
      'Forventet effekt',
      'Punktstatus',
      'Tilbagetrækningsbegrundelse',
    ],
  ];

  report.points.forEach((p: ImprovementPoint) => {
    rows.push([
      p.priority,
      p.category,
      p.title,
      p.observation,
      p.recommendation,
      p.expectedImpact,
      p.withdrawnAt ? `Tilbagetrukket (${p.withdrawnAt})` : 'Aktiv',
      p.withdrawalReason ?? '',
    ]);
  });

  const csvBody = rows
    .map((r) => r.map(escapeCsvCell).join(';'))
    .join('\r\n');

  const slug = report.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  return {
    filename: `olcea-gai-forbedringsrapport-${slug}.csv`,
    csvContent: `\uFEFF${csvBody}`,
  };
}

import type {
  CallAttemptEvent,
  ChannelId,
  ContactEventRecord,
  CreationMethod,
  DepartmentId,
  LeadRecord,
  MonthlyBookingRecord,
  MonthlyRejectionRecord,
  MonthlySnapshot,
  SellerName,
  ServiceId,
  TelephonySnapshot,
  TimeSlot,
} from '../types/dashboard';

export const ACTIVE_DEPTS: DepartmentId[] = [
  'aarhus',
  'odense',
  'slagelse',
  'aabenraa',
  'ringe',
];

export const ALL_SERVICES: ServiceId[] = ['linse', 'ojenlag', 'ojenlaege'];

export const ALL_CHANNELS: ChannelId[] = [
  'google',
  'meta',
  'henvisning',
  'direkte',
  'telefon',
  'andet',
];

export const ALL_SELLERS: SellerName[] = [
  'Linnea',
  'Mette',
  'Berit',
  'Ellen',
  'Ditte',
  'Camilla',
  'Natasja',
  'Anna',
];

const SLOTS: TimeSlot[] = ['08–10', '10–12', '12–14', '14–16', '16–18'];

function expandCounts<T extends string>(
  counts: Partial<Record<T, number>>,
): T[] {
  const result: T[] = [];
  (Object.entries(counts) as [T, number | undefined][]).forEach(([k, v]) => {
    const n = v ?? 0;
    for (let i = 0; i < n; i++) {
      result.push(k);
    }
  });
  return result;
}

function addMinutesToTimestamp(baseTs: string, minutesToAdd: number): string {
  const [datePart, timePart] = baseTs.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm) + minutesToAdd * 60000);
  const yy = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const da = String(dt.getUTCDate()).padStart(2, '0');
  const hr = String(dt.getUTCHours()).padStart(2, '0');
  const mi = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${yy}-${mo}-${da}T${hr}:${mi}`;
}

function slotForHour(ts: string): TimeSlot {
  const hour = Number(ts.split('T')[1].split(':')[0]);
  if (hour < 10) return '08–10';
  if (hour < 12) return '10–12';
  if (hour < 14) return '12–14';
  if (hour < 16) return '14–16';
  return '16–18';
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const da = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mo}-${da}`;
}

export const DAY_INFO_LABELS: Record<
  string,
  { dateLabel: string; shortLabel: string; isMondayCarryover: boolean }
> = {
  '2026-10-28': { dateLabel: 'Onsdag 28. oktober', shortLabel: 'Ons', isMondayCarryover: false },
  '2026-10-29': { dateLabel: 'Torsdag 29. oktober', shortLabel: 'Tor', isMondayCarryover: false },
  '2026-10-30': { dateLabel: 'Fredag 30. oktober', shortLabel: 'Fre', isMondayCarryover: false },
  '2026-11-02': { dateLabel: 'Mandag 2. november', shortLabel: 'Man', isMondayCarryover: true },
  '2026-11-03': { dateLabel: 'Tirsdag 3. november', shortLabel: 'Tir', isMondayCarryover: false },
  '2026-11-04': { dateLabel: 'Onsdag 4. november', shortLabel: 'Ons', isMondayCarryover: false },
  '2026-11-05': { dateLabel: 'Torsdag 5. november', shortLabel: 'Tor', isMondayCarryover: false },
  '2026-11-06': { dateLabel: 'Fredag 6. november', shortLabel: 'Fre', isMondayCarryover: false },
};

export const WEEKDAY_WINDOW_DAYS = [
  '2026-10-28',
  '2026-10-29',
  '2026-10-30',
  '2026-11-02',
  '2026-11-03',
  '2026-11-04',
  '2026-11-05',
  '2026-11-06',
] as const;

// ---------- UNIFIED DATED LEADS & EVENTS (Oct 1 – Nov 6, 2026) ----------
// Guarantees 100% consistency between daily KPIs, 5-day bar chart, lead statuses,
// employee attribution (uncontacted leads have assignedSeller), older-lead events,
// and Analyse cohort/time-series/channel calculations.

export const DEMO_LEADS: LeadRecord[] = (() => {
  const leads: LeadRecord[] = [];
  let attemptCounter = 1;
  const makeAttempt = (
    date: string,
    hourOffset: number,
    seller: SellerName,
  ): CallAttemptEvent => {
    const h = 8 + (hourOffset % 9);
    const m = (hourOffset * 17) % 60;
    const ts = `${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    return {
      id: `att-${attemptCounter++}`,
      date,
      timestamp: ts,
      timeSlot: slotForHour(ts),
      seller,
    };
  };

  // 1) OCTOBER 2026 COHORT (240 leads -> 198 contacted -> 154 booked FU -> 132 held FU -> 78 booked OP)
  // Channel breakdown across 240 Oct leads:
  const octChannels = expandCounts<ChannelId>({
    google: 70,
    meta: 52,
    henvisning: 42,
    direkte: 38,
    telefon: 24,
    andet: 14,
  });
  // Exact 154 bookings across channels for Oct:
  const octBookedQuotaByChannel: Record<ChannelId, number> = {
    google: 46,
    meta: 30,
    henvisning: 29,
    direkte: 25,
    telefon: 15,
    andet: 9,
  };
  const octBookedSeenByChannel: Record<ChannelId, number> = {
    google: 0,
    meta: 0,
    henvisning: 0,
    direkte: 0,
    telefon: 0,
    andet: 0,
  };
  const octDates = [
    '2026-10-01', '2026-10-02', '2026-10-05', '2026-10-06', '2026-10-07',
    '2026-10-08', '2026-10-09', '2026-10-12', '2026-10-13', '2026-10-14',
    '2026-10-15', '2026-10-16', '2026-10-19', '2026-10-20', '2026-10-21',
    '2026-10-22', '2026-10-23', '2026-10-26', '2026-10-27', '2026-10-28',
    '2026-10-29', '2026-10-30',
  ];

  // Track daily counts for Oct 28-30 so 5-day rolling chart works seamlessly for Nov 2..5
  const octLateDayCallsTarget: Record<string, number> = {
    '2026-10-28': 36,
    '2026-10-29': 41,
    '2026-10-30': 34,
  };
  const octLateDayCallsUsed: Record<string, number> = {
    '2026-10-28': 0,
    '2026-10-29': 0,
    '2026-10-30': 0,
  };

  const olderRejectionsSpec: {
    reason: string;
    dept: DepartmentId;
    service: ServiceId;
    channel: ChannelId;
    seller: SellerName;
  }[] = [
    { reason: 'Ingen interesse i forundersøgelsen', dept: 'aarhus', service: 'linse', channel: 'google', seller: 'Linnea' },
    { reason: 'Ingen interesse i forundersøgelsen', dept: 'odense', service: 'ojenlag', channel: 'meta', seller: 'Mette' },
    { reason: 'Ingen interesse i forundersøgelsen', dept: 'aabenraa', service: 'ojenlaege', channel: 'henvisning', seller: 'Ditte' },
    { reason: 'Booket andetsteds', dept: 'aarhus', service: 'ojenlag', channel: 'direkte', seller: 'Berit' },
    { reason: 'Booket andetsteds', dept: 'slagelse', service: 'linse', channel: 'google', seller: 'Ellen' },
    { reason: 'Ikke tilgængelig ved gentagne opkald', dept: 'odense', service: 'ojenlaege', channel: 'telefon', seller: 'Anna' },
    { reason: 'Ikke tilgængelig ved gentagne opkald', dept: 'ringe', service: 'linse', channel: 'meta', seller: 'Natasja' },
    { reason: 'For langt til afdelingen', dept: 'aabenraa', service: 'ojenlag', channel: 'andet', seller: 'Camilla' },
  ];

  // Remaining queue buckets for the 18 open earlier leads (completes 9, 6, 3, 2, 1 = 21 with Nov 6's 3 bucket-1 leads)
  const remainingQueueBuckets: (1 | 2 | 3 | 4 | 5)[] = [
    ...Array<1>(6).fill(1),
    ...Array<2>(6).fill(2),
    ...Array<3>(3).fill(3),
    ...Array<4>(2).fill(4),
    ...Array<5>(1).fill(5),
  ];

  // Pre-assign exact 154 booked leads across channels, then 44 contacted-not-booked = 198 contacted, leaving exact 42 uncontacted
  const octBookedFlags: boolean[] = octChannels.map((ch) => {
    if (octBookedSeenByChannel[ch] < octBookedQuotaByChannel[ch]) {
      octBookedSeenByChannel[ch] += 1;
      return true;
    }
    return false;
  });

  let extraContactedRemaining = 198 - 154; // 44
  let octHeldCount = 0;
  let octOpCount = 0;
  let octUncontactedIdx = 0;

  for (let i = 0; i < 240; i++) {
    const ch = octChannels[i];
    let dept = ACTIVE_DEPTS[i % ACTIVE_DEPTS.length];
    let service = ALL_SERVICES[i % ALL_SERVICES.length];
    let channel = ch;
    let seller = ALL_SELLERS[i % ALL_SELLERS.length];
    const creationMethod: CreationMethod =
      i % 4 === 0 ? 'online_booking' : i % 5 === 0 ? 'manuelt' : 'selvhenvendelse';

    const createdAt = octDates[i % octDates.length];
    const createdHour = 8 + (i % 8);
    const createdMin = (i * 11) % 60;
    const createdTimestamp = `${createdAt}T${String(createdHour).padStart(2, '0')}:${String(createdMin).padStart(2, '0')}`;

    const shouldBook = octBookedFlags[i];
    let shouldContact = shouldBook;
    if (!shouldBook && extraContactedRemaining > 0) {
      shouldContact = true;
      extraContactedRemaining -= 1;
    }

    const firstAttemptDelayMin = 15 + ((i * 23) % 165);
    const firstAttemptTs = addMinutesToTimestamp(
      createdTimestamp,
      firstAttemptDelayMin,
    );
    const firstAttemptDate = firstAttemptTs.split('T')[0];

    const attempts: CallAttemptEvent[] = [];
    let contactedAt: string | null = null;
    let contactedTimestamp: string | null = null;
    let contactedTimeSlot: TimeSlot | null = null;
    let bookedAt: string | null = null;
    let appointmentDate: string | null = null;
    let heldAt: string | null = null;
    let operationBookedAt: string | null = null;
    let rejectedAt: string | null = null;
    let rejectionReason: string | null = null;
    let queueBucket: 1 | 2 | 3 | 4 | 5 | null = null;

    if (shouldContact) {
      const attDate =
        firstAttemptDate <= '2026-10-30' ? firstAttemptDate : '2026-10-30';
      attempts.push(makeAttempt(attDate, i + 1, seller));
      if (attDate in octLateDayCallsUsed) {
        octLateDayCallsUsed[attDate] += 1;
      }

      const contactDelayMin = firstAttemptDelayMin + ((i % 3) * 140);
      contactedTimestamp = addMinutesToTimestamp(
        createdTimestamp,
        contactDelayMin,
      );
      const cDate = contactedTimestamp.split('T')[0];
      contactedAt = cDate <= '2026-10-31' ? cDate : '2026-10-30';
      contactedTimeSlot = slotForHour(contactedTimestamp);

      if (shouldBook) {
        const candidateBooked = addDays(contactedAt, i % 2);
        bookedAt = candidateBooked <= '2026-10-30' ? candidateBooked : '2026-10-30';
        appointmentDate = addDays(bookedAt, 3 + (i % 4));
        if (octHeldCount < 132 && appointmentDate <= '2026-11-05') {
          heldAt = appointmentDate;
          octHeldCount += 1;
          if (octOpCount < 78) {
            operationBookedAt = addDays(heldAt, 1);
            octOpCount += 1;
          }
        }
      } else if (i >= 190) {
        rejectedAt = contactedAt;
        rejectionReason = 'Ingen interesse i forundersøgelsen';
      }
    } else {
      // Exact 42 uncontacted Oct leads:
      // 0..17 -> 18 open ringerunde queue leads (buckets 6x1, 6x2, 3x3, 2x4, 1x5)
      // 18..25 -> 8 older rejections on 2026-11-06
      // 26..41 -> 16 rejected in October
      const uIdx = octUncontactedIdx++;
      if (uIdx < 18) {
        const bucket = remainingQueueBuckets[uIdx];
        queueBucket = bucket;
        for (let a = 0; a < bucket; a++) {
          const attDate = uIdx === 0 && a === bucket - 1 ? '2026-11-06' : '2026-10-31';
          attempts.push(makeAttempt(attDate, uIdx + a, seller));
        }
      } else if (uIdx < 26) {
        const spec = olderRejectionsSpec[uIdx - 18];
        dept = spec.dept;
        service = spec.service;
        channel = spec.channel;
        seller = spec.seller;
        attempts.push(makeAttempt('2026-11-03', uIdx, seller));
        rejectedAt = '2026-11-06';
        rejectionReason = spec.reason;
      } else {
        attempts.push(makeAttempt('2026-10-30', uIdx, seller));
        rejectedAt = '2026-10-30';
        rejectionReason = 'Ikke tilgængelig ved gentagne opkald';
      }
    }

    leads.push({
      id: `oct-lead-${i + 1}`,
      department: dept,
      service,
      channel,
      creationMethod,
      assignedSeller: seller,
      createdAt,
      createdTimestamp,
      callAttempts: attempts,
      contactedAt,
      contactedTimestamp,
      contactedTimeSlot,
      bookedAt,
      appointmentDate,
      heldAt,
      operationBookedAt,
      rejectedAt,
      rejectionReason,
      queueAttemptBucket: queueBucket,
    });
  }

  // Top up Oct 28-30 call attempts strictly on booked Oct leads so open queue stays clean
  const octBookedLeads = leads.filter((l) => l.bookedAt !== null);
  Object.entries(octLateDayCallsTarget).forEach(([d, target]) => {
    let idx = 0;
    while (octLateDayCallsUsed[d] < target) {
      const targetLead = octBookedLeads[idx % octBookedLeads.length];
      targetLead.callAttempts.push(
        makeAttempt(d, idx + 2, targetLead.assignedSeller),
      );
      octLateDayCallsUsed[d] += 1;
      idx += 1;
    }
  });

  // 2) OLDER OPEN LEADS FROM NOV 3–4 WITH EXPLICIT NOV 6 ACTIVITY (Bug #4 fix)
  // 1 older lead booked on Nov 6 (Aabenraa, ojenlag, direkte, Camilla)
  leads.push({
    id: 'older-nov6-booked-1',
    department: 'aabenraa',
    service: 'ojenlag',
    channel: 'direkte',
    creationMethod: 'selvhenvendelse',
    assignedSeller: 'Camilla',
    createdAt: '2026-11-04',
    createdTimestamp: '2026-11-04T10:15',
    callAttempts: [
      makeAttempt('2026-11-04', 2, 'Camilla'),
      makeAttempt('2026-11-06', 3, 'Camilla'),
    ],
    contactedAt: '2026-11-06',
    contactedTimestamp: '2026-11-06T10:40',
    contactedTimeSlot: '10–12',
    bookedAt: '2026-11-06',
    appointmentDate: '2026-11-11',
    heldAt: null,
    operationBookedAt: null,
    rejectedAt: null,
    rejectionReason: null,
  });

  // 1 older lead contacted on Nov 6 (not yet booked -> demonstrates older-lead contact on Nov 6)
  leads.push({
    id: 'older-nov6-contact-1',
    department: 'aarhus',
    service: 'linse',
    channel: 'google',
    creationMethod: 'selvhenvendelse',
    assignedSeller: 'Berit',
    createdAt: '2026-11-03',
    createdTimestamp: '2026-11-03T11:20',
    callAttempts: [
      makeAttempt('2026-11-04', 1, 'Berit'),
      makeAttempt('2026-11-06', 4, 'Berit'),
    ],
    contactedAt: '2026-11-06',
    contactedTimestamp: '2026-11-06T11:30',
    contactedTimeSlot: '10–12',
    bookedAt: null,
    appointmentDate: null,
    heldAt: null,
    operationBookedAt: null,
    rejectedAt: null,
    rejectionReason: null,
  });

  // 3) NOVEMBER 1–5 DAILY COHORTS
  // Nov 1 (Sunday -> 1 lead carried into Monday Nov 2 morning queue)
  leads.push({
    id: 'nov-01-lead-1',
    department: 'aarhus',
    service: 'linse',
    channel: 'google',
    creationMethod: 'online_booking',
    assignedSeller: 'Anna',
    createdAt: '2026-11-01',
    createdTimestamp: '2026-11-01T14:20',
    callAttempts: [makeAttempt('2026-11-02', 1, 'Anna')],
    contactedAt: '2026-11-02',
    contactedTimestamp: '2026-11-02T08:40',
    contactedTimeSlot: '08–10',
    contactedInWeekend: true,
    bookedAt: null,
    appointmentDate: null,
    heldAt: null,
    operationBookedAt: null,
    rejectedAt: null,
    rejectionReason: null,
  });

  const novEarlierDaysSpec: {
    date: string;
    totalLeads: number;
    contactedCount: number;
    weekendCount: number;
    callsTarget: number;
    bookedCount: number;
    heldCount: number;
  }[] = [
    { date: '2026-11-02', totalLeads: 31, contactedCount: 22, weekendCount: 7, callsTarget: 38, bookedCount: 6, heldCount: 4 },
    { date: '2026-11-03', totalLeads: 25, contactedCount: 20, weekendCount: 0, callsTarget: 44, bookedCount: 8, heldCount: 3 },
    { date: '2026-11-04', totalLeads: 24, contactedCount: 19, weekendCount: 0, callsTarget: 40, bookedCount: 7, heldCount: 2 },
    { date: '2026-11-05', totalLeads: 26, contactedCount: 21, weekendCount: 0, callsTarget: 46, bookedCount: 9, heldCount: 0 },
  ];

  const methods: CreationMethod[] = ['selvhenvendelse', 'manuelt', 'online_booking'];

  novEarlierDaysSpec.forEach((daySpec) => {
    const dayLeads: LeadRecord[] = [];
    for (let i = 0; i < daySpec.totalLeads; i++) {
      const dept = ACTIVE_DEPTS[i % ACTIVE_DEPTS.length];
      const service = ALL_SERVICES[i % ALL_SERVICES.length];
      const channel = ALL_CHANNELS[i % ALL_CHANNELS.length];
      const isWeekend = daySpec.date === '2026-11-02' && i < daySpec.weekendCount;
      const seller = isWeekend
        ? i % 2 === 0
          ? 'Anna'
          : 'Natasja'
        : ALL_SELLERS[i % ALL_SELLERS.length];
      const isContacted = i < daySpec.contactedCount;
      const isBooked = i < daySpec.bookedCount;
      const isHeld = i < daySpec.heldCount;

      const createdHour = 8 + (i % 7);
      const createdMin = (i * 9) % 60;
      const createdTimestamp = `${daySpec.date}T${String(createdHour).padStart(2, '0')}:${String(createdMin).padStart(2, '0')}`;

      const attempts: CallAttemptEvent[] = [];
      if (isContacted || !isContacted) {
        // Every uncontacted Nov 2-5 lead in this demo was closed by end of day so Nov 6 queue equals exact 21
        if (isContacted || i >= daySpec.totalLeads - 2) {
          attempts.push(makeAttempt(daySpec.date, i + 1, seller));
        }
      }

      const contactTs = isContacted
        ? addMinutesToTimestamp(createdTimestamp, 25 + (i % 5) * 35)
        : null;

      dayLeads.push({
        id: `${daySpec.date}-lead-${i + 1}`,
        department: dept,
        service,
        channel,
        creationMethod: methods[i % methods.length],
        assignedSeller: seller,
        createdAt: daySpec.date,
        createdTimestamp,
        callAttempts: attempts,
        contactedAt: isContacted ? daySpec.date : null,
        contactedTimestamp: contactTs,
        contactedTimeSlot: contactTs ? slotForHour(contactTs) : null,
        contactedInWeekend: isWeekend,
        bookedAt: isBooked ? daySpec.date : null,
        appointmentDate: isBooked ? addDays(daySpec.date, 2) : null,
        heldAt: isHeld ? addDays(daySpec.date, 2) : null,
        operationBookedAt: null,
        rejectedAt: !isContacted && i >= daySpec.totalLeads - 2 ? daySpec.date : null,
        rejectionReason:
          !isContacted && i >= daySpec.totalLeads - 2
            ? 'Ikke tilgængelig ved gentagne opkald'
            : null,
      });
    }

    const existingCallsOnDate =
      leads.reduce(
        (acc, l) =>
          acc + l.callAttempts.filter((a) => a.date === daySpec.date).length,
        0,
      ) +
      dayLeads.reduce(
        (acc, l) =>
          acc + l.callAttempts.filter((a) => a.date === daySpec.date).length,
        0,
      );
    let needed = daySpec.callsTarget - existingCallsOnDate;
    let ptr = 0;
    while (needed > 0) {
      const target = dayLeads[ptr % daySpec.contactedCount];
      target.callAttempts.push(
        makeAttempt(daySpec.date, ptr + 3, target.assignedSeller),
      );
      needed -= 1;
      ptr += 1;
    }

    leads.push(...dayLeads);
  });

  // 4) FRIDAY 6 NOVEMBER 2026 COHORT (Exact 22 new leads: 12 selvhenvendelser, 4 manuelt, 6 online_booking; 15 contacted; 3 booked from new + 1 from older = 4 booked!)
  const friCreationMethods: CreationMethod[] = [
    ...Array<CreationMethod>(12).fill('selvhenvendelse'),
    ...Array<CreationMethod>(4).fill('manuelt'),
    ...Array<CreationMethod>(6).fill('online_booking'),
  ];

  const friSpecs: {
    seller: SellerName;
    contacted: boolean;
    booked: boolean;
    rejected: boolean;
    initialAttemptsOnNov6: number;
    dept: DepartmentId;
    service: ServiceId;
    channel: ChannelId;
    queueBucket?: 1 | 2 | 3 | 4 | 5 | null;
  }[] = [
    { seller: 'Linnea', contacted: true, booked: true, rejected: false, initialAttemptsOnNov6: 1, dept: 'aarhus', service: 'ojenlag', channel: 'google' },
    { seller: 'Mette', contacted: true, booked: true, rejected: false, initialAttemptsOnNov6: 1, dept: 'odense', service: 'linse', channel: 'meta' },
    { seller: 'Berit', contacted: true, booked: true, rejected: false, initialAttemptsOnNov6: 1, dept: 'aarhus', service: 'ojenlaege', channel: 'henvisning' },
    { seller: 'Linnea', contacted: true, booked: false, rejected: true, initialAttemptsOnNov6: 1, dept: 'aarhus', service: 'linse', channel: 'google' },
    { seller: 'Linnea', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'aarhus', service: 'linse', channel: 'google' },
    { seller: 'Mette', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'slagelse', service: 'ojenlag', channel: 'google' },
    { seller: 'Mette', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'ringe', service: 'ojenlaege', channel: 'meta' },
    { seller: 'Berit', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'odense', service: 'linse', channel: 'henvisning' },
    { seller: 'Ellen', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'aarhus', service: 'ojenlag', channel: 'google' },
    { seller: 'Ellen', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'slagelse', service: 'linse', channel: 'direkte' },
    { seller: 'Ditte', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'aabenraa', service: 'ojenlag', channel: 'meta' },
    { seller: 'Ditte', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'ringe', service: 'linse', channel: 'andet' },
    { seller: 'Camilla', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'odense', service: 'ojenlag', channel: 'telefon' },
    { seller: 'Natasja', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'aarhus', service: 'ojenlaege', channel: 'telefon' },
    { seller: 'Anna', contacted: true, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'odense', service: 'ojenlag', channel: 'direkte' },
    { seller: 'Linnea', contacted: false, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'aarhus', service: 'linse', channel: 'google', queueBucket: 1 },
    { seller: 'Mette', contacted: false, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'odense', service: 'ojenlag', channel: 'meta', queueBucket: 1 },
    { seller: 'Berit', contacted: false, booked: false, rejected: false, initialAttemptsOnNov6: 1, dept: 'slagelse', service: 'ojenlaege', channel: 'henvisning', queueBucket: 1 },
    { seller: 'Ellen', contacted: false, booked: false, rejected: false, initialAttemptsOnNov6: 0, dept: 'aabenraa', service: 'linse', channel: 'google', queueBucket: null },
    { seller: 'Ditte', contacted: false, booked: false, rejected: false, initialAttemptsOnNov6: 0, dept: 'ringe', service: 'ojenlag', channel: 'direkte', queueBucket: null },
    { seller: 'Natasja', contacted: false, booked: false, rejected: false, initialAttemptsOnNov6: 0, dept: 'aarhus', service: 'ojenlag', channel: 'telefon', queueBucket: null },
    { seller: 'Anna', contacted: false, booked: false, rejected: false, initialAttemptsOnNov6: 0, dept: 'odense', service: 'linse', channel: 'andet', queueBucket: null },
  ];

  friSpecs.forEach((item, idx) => {
    const createdHour = 8 + (idx % 6);
    const createdMin = (idx * 7) % 60;
    const createdTimestamp = `2026-11-06T${String(createdHour).padStart(2, '0')}:${String(createdMin).padStart(2, '0')}`;
    const attempts: CallAttemptEvent[] = [];
    for (let a = 0; a < item.initialAttemptsOnNov6; a++) {
      attempts.push(makeAttempt('2026-11-06', idx + a, item.seller));
    }
    const contactTs = item.contacted
      ? addMinutesToTimestamp(createdTimestamp, 22 + (idx % 4) * 18)
      : null;

    leads.push({
      id: `fri-lead-${idx + 1}`,
      department: item.dept,
      service: item.service,
      channel: item.channel,
      creationMethod: friCreationMethods[idx],
      assignedSeller: item.seller,
      createdAt: '2026-11-06',
      createdTimestamp,
      callAttempts: attempts,
      contactedAt: item.contacted ? '2026-11-06' : null,
      contactedTimestamp: contactTs,
      contactedTimeSlot: contactTs ? slotForHour(contactTs) : null,
      bookedAt: item.booked ? '2026-11-06' : null,
      appointmentDate: item.booked ? '2026-11-12' : null,
      heldAt: null,
      operationBookedAt: null,
      rejectedAt: item.rejected ? '2026-11-06' : null,
      rejectionReason: item.rejected ? 'Pris / økonomi' : null,
      queueAttemptBucket: item.queueBucket ?? null,
    });
  });

  return leads;
})();

export const DAILY_CAPACITY_BY_DATE: Record<
  string,
  Partial<Record<DepartmentId, number>>
> = {
  '2026-11-06': { aarhus: 22, odense: 16, slagelse: 12, aabenraa: 11, ringe: 8 },
  '2026-11-05': { aarhus: 24, odense: 18, slagelse: 14, aabenraa: 12, ringe: 9 },
  '2026-11-04': { aarhus: 22, odense: 17, slagelse: 13, aabenraa: 11, ringe: 9 },
  '2026-11-03': { aarhus: 24, odense: 18, slagelse: 13, aabenraa: 12, ringe: 8 },
  '2026-11-02': { aarhus: 23, odense: 17, slagelse: 12, aabenraa: 11, ringe: 9 },
};

// ---------- MONTHLY SNAPSHOTS (Pages 2 & 3 Reference: 169 bookings in Nov 2026) ----------

const NOV_BOOKINGS: MonthlyBookingRecord[] = (() => {
  const matrix: { dept: DepartmentId; service: ServiceId; count: number }[] = [
    { dept: 'aarhus', service: 'linse', count: 16 },
    { dept: 'odense', service: 'linse', count: 9 },
    { dept: 'slagelse', service: 'linse', count: 6 },
    { dept: 'aabenraa', service: 'linse', count: 6 },
    { dept: 'ringe', service: 'linse', count: 4 },

    { dept: 'aarhus', service: 'ojenlag', count: 30 },
    { dept: 'odense', service: 'ojenlag', count: 22 },
    { dept: 'slagelse', service: 'ojenlag', count: 12 },
    { dept: 'aabenraa', service: 'ojenlag', count: 15 },
    { dept: 'ringe', service: 'ojenlag', count: 13 },

    { dept: 'aarhus', service: 'ojenlaege', count: 16 },
    { dept: 'odense', service: 'ojenlaege', count: 7 },
    { dept: 'slagelse', service: 'ojenlaege', count: 6 },
    { dept: 'aabenraa', service: 'ojenlaege', count: 4 },
    { dept: 'ringe', service: 'ojenlaege', count: 3 },
  ];

  const slots: { dept: DepartmentId; service: ServiceId }[] = [];
  matrix.forEach((entry) => {
    for (let i = 0; i < entry.count; i++) {
      slots.push({ dept: entry.dept, service: entry.service });
    }
  });

  const sellersPool = expandCounts<SellerName>({
    Linnea: 28,
    Mette: 26,
    Berit: 24,
    Ellen: 22,
    Ditte: 21,
    Camilla: 19,
    Natasja: 16,
    Anna: 13,
  });

  const channelsPool = expandCounts<ChannelId>({
    google: 50,
    meta: 34,
    henvisning: 31,
    direkte: 27,
    telefon: 17,
    andet: 10,
  });

  const novDates = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'];

  return slots.map((slot, idx) => ({
    id: `nov-b-${idx + 1}`,
    department: slot.dept,
    service: slot.service,
    seller: sellersPool[(idx * 7) % 169],
    channel: channelsPool[(idx * 11) % 169],
    date: novDates[idx % novDates.length],
  }));
})();

const NOV_REJECTIONS: MonthlyRejectionRecord[] = (() => {
  const reasons = expandCounts<string>({
    'Ingen interesse i forundersøgelsen': 38,
    'Ønsker ikke at blive ringet op': 27,
    'Booket andetsteds': 19,
    'For langt til afdelingen': 15,
    'Pris / økonomi': 11,
  });
  const records: MonthlyRejectionRecord[] = reasons.map((reason, i) => ({
    id: `nov-rej-${i + 1}`,
    reason,
    isUnclassified: false,
    department: ACTIVE_DEPTS[i % ACTIVE_DEPTS.length],
    service: ALL_SERVICES[i % ALL_SERVICES.length],
    channel: ALL_CHANNELS[i % ALL_CHANNELS.length],
    seller: ALL_SELLERS[i % ALL_SELLERS.length],
  }));

  for (let j = 0; j < 8; j++) {
    records.push({
      id: `nov-rej-unclass-${j + 1}`,
      reason: 'Uklassificeret',
      isUnclassified: true,
      department: ACTIVE_DEPTS[j % ACTIVE_DEPTS.length],
      service: ALL_SERVICES[j % ALL_SERVICES.length],
      channel: ALL_CHANNELS[j % ALL_CHANNELS.length],
      seller: ALL_SELLERS[j % ALL_SELLERS.length],
    });
  }
  return records;
})();

const OCT_BOOKINGS: MonthlyBookingRecord[] = DEMO_LEADS.filter(
  (l) => l.bookedAt && l.bookedAt.startsWith('2026-10'),
).map((l, idx) => ({
  id: `oct-b-${idx + 1}`,
  department: l.department,
  service: l.service,
  channel: l.channel,
  seller: l.assignedSeller,
  date: l.bookedAt!,
}));

const OCT_REJECTIONS: MonthlyRejectionRecord[] = NOV_REJECTIONS.slice(0, 98).map(
  (r, i) => ({
    ...r,
    id: `oct-rej-${i + 1}`,
  }),
);

export const MONTHLY_SNAPSHOTS: Record<string, MonthlySnapshot> = {
  '2026-11': {
    month: '2026-11',
    monthLabel: 'november 2026',
    bookings: NOV_BOOKINGS,
    capacityByDepartment: {
      aarhus: 110,
      odense: 80,
      slagelse: 60,
      aabenraa: 55,
      ringe: 40,
    },
    operationCapacityByDepartment: {
      aarhus: null,
      odense: null,
      slagelse: null,
      aabenraa: null,
      ringe: null,
    },
    rejections: NOV_REJECTIONS,
  },
  '2026-10': {
    month: '2026-10',
    monthLabel: 'oktober 2026',
    bookings: OCT_BOOKINGS,
    capacityByDepartment: {
      aarhus: 105,
      odense: 75,
      slagelse: 55,
      aabenraa: 50,
      ringe: 38,
    },
    operationCapacityByDepartment: {
      aarhus: null,
      odense: null,
      slagelse: null,
      aabenraa: null,
      ringe: null,
    },
    rejections: OCT_REJECTIONS,
  },
};

// ---------- DATED CONTACT EVENTS FOR HEATMAP (Week 44, Week 45, Oct & Nov) ----------

const WEEK45_DATES: {
  date: string;
  dayKey: 'man' | 'tir' | 'ons' | 'tor' | 'fre' | 'lor' | 'son';
  counts: number[];
}[] = [
  { date: '2026-11-02', dayKey: 'man', counts: [6, 14, 9, 11, 3] },
  { date: '2026-11-03', dayKey: 'tir', counts: [8, 16, 12, 13, 4] },
  { date: '2026-11-04', dayKey: 'ons', counts: [5, 11, 7, 9, 2] },
  { date: '2026-11-05', dayKey: 'tor', counts: [9, 18, 13, 15, 5] },
  { date: '2026-11-06', dayKey: 'fre', counts: [4, 9, 6, 7, 2] },
  { date: '2026-11-07', dayKey: 'lor', counts: [2, 5, 6, 4, 1] },
  { date: '2026-11-08', dayKey: 'son', counts: [1, 3, 4, 3, 1] },
];

const WEEK44_DATES: {
  date: string;
  dayKey: 'man' | 'tir' | 'ons' | 'tor' | 'fre' | 'lor' | 'son';
  counts: number[];
}[] = [
  { date: '2026-10-26', dayKey: 'man', counts: [5, 12, 8, 10, 4] },
  { date: '2026-10-27', dayKey: 'tir', counts: [7, 15, 11, 14, 3] },
  { date: '2026-10-28', dayKey: 'ons', counts: [6, 13, 9, 11, 2] },
  { date: '2026-10-29', dayKey: 'tor', counts: [8, 16, 12, 13, 4] },
  { date: '2026-10-30', dayKey: 'fre', counts: [5, 10, 7, 8, 2] },
  { date: '2026-10-31', dayKey: 'lor', counts: [1, 4, 5, 3, 1] },
  { date: '2026-11-01', dayKey: 'son', counts: [1, 2, 3, 2, 1] },
];

const EARLIER_OCT_DATES: {
  date: string;
  dayKey: 'man' | 'tir' | 'ons' | 'tor' | 'fre' | 'lor' | 'son';
  counts: number[];
}[] = [
  { date: '2026-10-19', dayKey: 'man', counts: [5, 11, 8, 9, 3] },
  { date: '2026-10-20', dayKey: 'tir', counts: [7, 14, 10, 12, 4] },
  { date: '2026-10-21', dayKey: 'ons', counts: [5, 10, 7, 9, 2] },
  { date: '2026-10-22', dayKey: 'tor', counts: [8, 15, 11, 13, 4] },
  { date: '2026-10-23', dayKey: 'fre', counts: [4, 9, 6, 7, 2] },
  { date: '2026-10-24', dayKey: 'lor', counts: [2, 4, 4, 3, 1] },
  { date: '2026-10-25', dayKey: 'son', counts: [1, 2, 3, 2, 1] },
];

export const CONTACT_EVENTS: ContactEventRecord[] = (() => {
  const events: ContactEventRecord[] = [];
  let seq = 1;
  [...EARLIER_OCT_DATES, ...WEEK44_DATES, ...WEEK45_DATES].forEach((day) => {
    day.counts.forEach((count, slotIdx) => {
      const timeSlot = SLOTS[slotIdx];
      for (let i = 0; i < count; i++) {
        events.push({
          id: `ce-${seq++}`,
          date: day.date,
          dayKey: day.dayKey,
          timeSlot,
          department: ACTIVE_DEPTS[(seq + i) % ACTIVE_DEPTS.length],
          service: ALL_SERVICES[(seq + slotIdx) % ALL_SERVICES.length],
          channel: ALL_CHANNELS[(seq * 3 + i) % ALL_CHANNELS.length],
          seller: ALL_SELLERS[(seq * 5 + i) % ALL_SELLERS.length],
        });
      }
    });
  });
  return events;
})();

export const FULL_DAY_NAMES: Record<string, string> = {
  man: 'mandag',
  tir: 'tirsdag',
  ons: 'onsdag',
  tor: 'torsdag',
  fre: 'fredag',
  lor: 'lørdag',
  son: 'søndag',
};

// ---------- TELEPHONY SNAPSHOT (Fictional point-in-time demo snapshot) ----------

export const TELEPHONY_TODAY_SNAPSHOT: TelephonySnapshot = {
  snapshotTimeLabel: 'Øjebliksbillede kl. 14:30 (fiktive demotal)',
  byDepartment: [
    { department: 'aarhus', inbound: 14, outbound: 18, missed: 0, inQueue: 0 },
    { department: 'odense', inbound: 10, outbound: 14, missed: 1, inQueue: 0 },
    { department: 'slagelse', inbound: 7, outbound: 9, missed: 0, inQueue: 0 },
    { department: 'aabenraa', inbound: 6, outbound: 8, missed: 0, inQueue: 0 },
    { department: 'ringe', inbound: 4, outbound: 6, missed: 0, inQueue: 0 },
  ],
};

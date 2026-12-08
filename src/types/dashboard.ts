export type DepartmentId =
  | 'aarhus'
  | 'odense'
  | 'slagelse'
  | 'aabenraa'
  | 'ringe'
  | 'holstebro'
  | 'fredericia';

export type ServiceId = 'linse' | 'ojenlag' | 'ojenlaege';

export type ChannelId =
  | 'google'
  | 'meta'
  | 'henvisning'
  | 'direkte'
  | 'telefon'
  | 'andet';

export type SellerName =
  | 'Linnea'
  | 'Mette'
  | 'Berit'
  | 'Ellen'
  | 'Ditte'
  | 'Camilla'
  | 'Natasja'
  | 'Anna';

export type CreationMethod = 'selvhenvendelse' | 'manuelt' | 'online_booking';

export type PerformanceStatus =
  | 'Høj målopfyldelse'
  | 'Moderat målopfyldelse'
  | 'Lav målopfyldelse';

export type AdminPageId =
  | 'dagsoverblik'
  | 'maanedsoverblik'
  | 'supplerende'
  | 'forbedringspunkter'
  | 'indstillinger';

export type SettingsTabId = 'maal_farver' | 'storskaerm' | 'afdelinger';

export type PresentationScreenId =
  | 'dagsoverblik'
  | 'maanedsoverblik'
  | 'supplerende_tidspunkt'
  | 'supplerende_kanal'
  | 'supplerende_kapacitet_afvisninger'
  | 'supplerende_telefoni';

export type HeatmapPeriodType = 'uge' | 'dag' | 'maaned' | 'valgfri';

export type TimeSlot = '08–10' | '10–12' | '12–14' | '14–16' | '16–18';

export type LeadStatus =
  | 'Afventer første kontakt'
  | 'Kontakt endnu ikke opnået'
  | 'Kontaktet – afventer afklaring'
  | 'Booket'
  | 'Afvist';

export interface DepartmentConfig {
  id: DepartmentId;
  name: string;
  shortName: string;
  color: string;
  colorName: string;
  hasData: boolean;
}

export interface ServiceConfig {
  id: ServiceId;
  label: string;
  shortLabel: string;
}

export interface ChannelConfig {
  id: ChannelId;
  label: string;
  color: string;
}

export interface FilterState {
  ydelse: ServiceId | 'alle';
  kanal: ChannelId | 'alle';
  afdeling: DepartmentId | 'alle';
  medarbejder: SellerName | 'alle';
  dato: string; // e.g., '2026-11-06'
  maaned: string; // e.g., '2026-11'
}

export interface ThresholdRule {
  greenFrom: number; // >= e.g. 90
  yellowFrom: number; // >= e.g. 70, < greenFrom => yellow, < yellowFrom => red
}

export interface MonthTargetConfig {
  monthlyByService: Record<ServiceId, number>;
  monthlyByDepartment: Record<DepartmentId, number | null>;
}

export interface TargetConfig {
  targetsByMonth: Record<string, MonthTargetConfig>;
  daily: {
    nyeLeadsKontaktet: number;
    booketInd: number;
  };
  defaultThresholds: ThresholdRule;
  serviceThresholds: Record<ServiceId, ThresholdRule>;
  departmentThresholds: Record<DepartmentId, ThresholdRule>;
  departmentColors: Record<DepartmentId, string>;
}

export interface ChangeLogEntry {
  id: string;
  timestamp: string;
  fieldLabel: string;
  previousValue: string;
  newValue: string;
}

export interface VisibilityConfig {
  // Visninger og rotation
  visDagsoverblik: boolean;
  visMaanedsoverblik: boolean;
  automatiskRotation: boolean;
  rotationsIntervalSekunder: 60 | 120 | 300 | 600;
  visSupplerendeTidspunkt: boolean;
  visSupplerendeKanal: boolean;
  visSupplerendeKapacitetAfvisninger: boolean;
  visSupplerendeTelefoni: boolean;

  // Dagsoverblik på storskærm
  dagsNyeLeads: boolean;
  dagsKontaktet: boolean;
  dagsOpkaldsforsog: boolean;
  dagsBookedeForundersogelser: boolean;
  dagsOpkaldVsBooket: boolean;
  dagsRingerunde: boolean;
  dagsLeadStatus: boolean;
  dagsWeekendInfo: boolean;
  dagsAfvisningsaarsager: boolean;
  dagsAfdelingstabel: boolean;
  dagsMedarbejdere: boolean;

  // Månedsoverblik på storskærm
  maanedYdelserModMaal: boolean;
  maanedSamletMaal: boolean;
  maanedAfdelingerModMaal: boolean;
  maanedAfdelingsforklaring: boolean;
  maanedMedarbejdere: boolean;
  maanedStatusFarver: boolean;
  maanedBookingkapacitet: boolean;
  maanedAfvisningsaarsager: boolean;
}

export interface SharedDashboardSettings {
  targets: TargetConfig;
  visibility: VisibilityConfig;
  presentationFilters: FilterState;
  changeLog: ChangeLogEntry[];
}

export interface CallAttemptEvent {
  id: string;
  date: string; // 'YYYY-MM-DD'
  timestamp: string; // 'YYYY-MM-DDTHH:mm'
  timeSlot: TimeSlot;
  seller: SellerName;
}

export interface LeadRecord {
  id: string;
  department: DepartmentId;
  service: ServiceId;
  channel: ChannelId;
  creationMethod: CreationMethod;
  assignedSeller: SellerName;
  createdAt: string; // 'YYYY-MM-DD'
  createdTimestamp: string; // 'YYYY-MM-DDTHH:mm'
  callAttempts: CallAttemptEvent[];
  contactedAt: string | null; // 'YYYY-MM-DD'
  contactedTimestamp: string | null; // 'YYYY-MM-DDTHH:mm'
  contactedTimeSlot: TimeSlot | null;
  contactedInWeekend?: boolean;
  bookedAt: string | null; // 'YYYY-MM-DD'
  appointmentDate: string | null; // 'YYYY-MM-DD'
  heldAt: string | null; // 'YYYY-MM-DD'
  operationBookedAt: string | null; // 'YYYY-MM-DD'
  rejectedAt: string | null; // 'YYYY-MM-DD'
  rejectionReason: string | null;
  isUnclassifiedRejection?: boolean;
  queueAttemptBucket?: 1 | 2 | 3 | 4 | 5 | null;
}

export interface ContactEventRecord {
  id: string;
  date: string; // 'YYYY-MM-DD'
  dayKey: 'man' | 'tir' | 'ons' | 'tor' | 'fre' | 'lor' | 'son';
  timeSlot: TimeSlot;
  department: DepartmentId;
  service: ServiceId;
  channel: ChannelId;
  seller: SellerName;
}

export interface MonthlyBookingRecord {
  id: string;
  department: DepartmentId;
  service: ServiceId;
  channel: ChannelId;
  seller: SellerName;
  date: string; // 'YYYY-MM-DD'
}

export interface MonthlyRejectionRecord {
  id: string;
  reason: string;
  isUnclassified?: boolean;
  department: DepartmentId;
  service: ServiceId;
  channel: ChannelId;
  seller: SellerName;
}

export interface MonthlySnapshot {
  month: string;
  monthLabel: string;
  bookings: MonthlyBookingRecord[];
  capacityByDepartment: Partial<Record<DepartmentId, number>>;
  operationCapacityByDepartment?: Partial<Record<DepartmentId, number | null>>;
  rejections: MonthlyRejectionRecord[];
}

export interface TelephonyDepartmentSnapshot {
  department: DepartmentId;
  inbound: number;
  outbound: number;
  missed: number;
  inQueue: number;
}

export interface TelephonySnapshot {
  snapshotTimeLabel: string;
  byDepartment: TelephonyDepartmentSnapshot[];
}

export interface HeatmapMatrix {
  periodId: string;
  periodLabel: string;
  slots: readonly TimeSlot[];
  days: readonly { key: string; label: string; values: number[] }[];
}

export type ComparisonMetric =
  | 'nye_leads'
  | 'kontaktede_leads'
  | 'bookede_forundersogelser'
  | 'bookingrate';

export type ComparisonAggregation = 'dag' | 'uge' | 'maaned';

export type ImprovementFocusArea =
  | 'samlet'
  | 'dagsoverblik'
  | 'maanedsoverblik'
  | 'konverteringer'
  | 'kanaler_afvisninger';

export type ImprovementPriority = 'Høj' | 'Middel' | 'Lav';

export type ImprovementCategory =
  | 'Responstid'
  | 'Ringerunde'
  | 'Målopfyldelse'
  | 'Kapacitet'
  | 'Afvisningsårsager'
  | 'Kanaler'
  | 'Telefoni';

export interface ImprovementPoint {
  id: string;
  title: string;
  category: ImprovementCategory;
  priority: ImprovementPriority;
  observation: string;
  recommendation: string;
  expectedImpact: string;
  withdrawnAt: string | null;
  withdrawalReason: string | null;
}

export interface ImprovementReport {
  id: string;
  createdAt: string;
  title: string;
  focusArea: ImprovementFocusArea;
  scopeLabel: string;
  dateLabel: string;
  monthLabel: string;
  executiveSummary: string;
  points: ImprovementPoint[];
  withdrawnAt: string | null;
  withdrawalReason: string | null;
}


import type {
  ChannelConfig,
  ChannelId,
  DepartmentConfig,
  DepartmentId,
  FilterState,
  SellerName,
  ServiceConfig,
  ServiceId,
  SharedDashboardSettings,
  TargetConfig,
  TimeSlot,
  VisibilityConfig,
} from '../types/dashboard';

export const DEPARTMENTS: DepartmentConfig[] = [
  {
    id: 'aarhus',
    name: 'Aarhus C',
    shortName: 'Aarhus',
    color: '#259B56',
    colorName: 'Grøn',
    hasData: true,
  },
  {
    id: 'odense',
    name: 'Odense C',
    shortName: 'Odense',
    color: '#8B5E34',
    colorName: 'Brun',
    hasData: true,
  },
  {
    id: 'slagelse',
    name: 'Slagelse',
    shortName: 'Slagelse',
    color: '#1D216B',
    colorName: 'Mørkeblå',
    hasData: true,
  },
  {
    id: 'aabenraa',
    name: 'Aabenraa',
    shortName: 'Aabenraa',
    color: '#175938',
    colorName: 'Mørkegrøn',
    hasData: true,
  },
  {
    id: 'ringe',
    name: 'Ringe',
    shortName: 'Ringe',
    color: '#13B5A2',
    colorName: 'Tyrkis',
    hasData: true,
  },
  {
    id: 'holstebro',
    name: 'Holstebro',
    shortName: 'Holstebro',
    color: '#7C3AED',
    colorName: 'Lilla',
    hasData: false,
  },
  {
    id: 'fredericia',
    name: 'Fredericia',
    shortName: 'Fredericia',
    color: '#2563EB',
    colorName: 'Mellemblå',
    hasData: false,
  },
];

export const DEPARTMENT_MAP: Record<DepartmentId, DepartmentConfig> =
  Object.fromEntries(DEPARTMENTS.map((d) => [d.id, d])) as Record<
    DepartmentId,
    DepartmentConfig
  >;

export const SERVICES: ServiceConfig[] = [
  {
    id: 'linse',
    label: 'Forundersøgelse linse',
    shortLabel: 'Linse',
  },
  {
    id: 'ojenlag',
    label: 'Forundersøgelse øjenlåg',
    shortLabel: 'Øjenlåg',
  },
  {
    id: 'ojenlaege',
    label: 'Forundersøgelse øjenlægeundersøgelse',
    shortLabel: 'Øjenlægeundersøgelse',
  },
];

export const SERVICE_MAP: Record<ServiceId, ServiceConfig> = Object.fromEntries(
  SERVICES.map((s) => [s.id, s]),
) as Record<ServiceId, ServiceConfig>;

export const CHANNELS: ChannelConfig[] = [
  { id: 'google', label: 'Google annoncer', color: '#16165A' },
  { id: 'meta', label: 'Meta annoncer', color: '#4448B8' },
  { id: 'henvisning', label: 'Henvisning fra læge', color: '#EAB308' },
  { id: 'direkte', label: 'Direkte / organisk', color: '#1E8E4E' },
  { id: 'telefon', label: 'Telefon', color: '#D9463E' },
  { id: 'andet', label: 'Andet', color: '#8B90DE' },
];

export const CHANNEL_MAP: Record<ChannelId, ChannelConfig> = Object.fromEntries(
  CHANNELS.map((c) => [c.id, c]),
) as Record<ChannelId, ChannelConfig>;

export const SELLERS: SellerName[] = [
  'Linnea',
  'Mette',
  'Berit',
  'Ellen',
  'Ditte',
  'Camilla',
  'Natasja',
  'Anna',
];

export const TIME_SLOTS: readonly TimeSlot[] = [
  '08–10',
  '10–12',
  '12–14',
  '14–16',
  '16–18',
];

export const DAILY_REJECTION_REASONS: string[] = [
  'Ingen interesse i forundersøgelsen',
  'Booket andetsteds',
  'Ikke tilgængelig ved gentagne opkald',
  'For langt til afdelingen',
  'Pris / økonomi',
];

export const MONTHLY_REJECTION_REASONS: string[] = [
  'Ingen interesse i forundersøgelsen',
  'Ønsker ikke at blive ringet op',
  'Booket andetsteds',
  'For langt til afdelingen',
  'Pris / økonomi',
];

export const DEFAULT_ADMIN_FILTERS: FilterState = {
  ydelse: 'alle',
  kanal: 'alle',
  afdeling: 'alle',
  medarbejder: 'alle',
  dato: '2026-11-06',
  maaned: '2026-11',
};

export const DEFAULT_TARGETS: TargetConfig = {
  targetsByMonth: {
    '2026-11': {
      monthlyByService: {
        linse: 60,
        ojenlag: 100,
        ojenlaege: 50,
      },
      monthlyByDepartment: {
        aarhus: 75,
        odense: 50,
        slagelse: 35,
        aabenraa: 30,
        ringe: 20,
        holstebro: null,
        fredericia: null,
      },
    },
    '2026-10': {
      monthlyByService: {
        linse: 55,
        ojenlag: 90,
        ojenlaege: 45,
      },
      monthlyByDepartment: {
        aarhus: 68,
        odense: 45,
        slagelse: 32,
        aabenraa: 27,
        ringe: 18,
        holstebro: null,
        fredericia: null,
      },
    },
  },
  daily: {
    nyeLeadsKontaktet: 20,
    booketInd: 10,
  },
  defaultThresholds: {
    greenFrom: 90,
    yellowFrom: 70,
  },
  serviceThresholds: {
    linse: { greenFrom: 90, yellowFrom: 70 },
    ojenlag: { greenFrom: 90, yellowFrom: 70 },
    ojenlaege: { greenFrom: 90, yellowFrom: 70 },
  },
  departmentThresholds: {
    aarhus: { greenFrom: 90, yellowFrom: 70 },
    odense: { greenFrom: 90, yellowFrom: 70 },
    slagelse: { greenFrom: 90, yellowFrom: 70 },
    aabenraa: { greenFrom: 90, yellowFrom: 70 },
    ringe: { greenFrom: 90, yellowFrom: 70 },
    holstebro: { greenFrom: 90, yellowFrom: 70 },
    fredericia: { greenFrom: 90, yellowFrom: 70 },
  },
  departmentColors: {
    aarhus: '#259B56',
    odense: '#8B5E34',
    slagelse: '#1D216B',
    aabenraa: '#175938',
    ringe: '#13B5A2',
    holstebro: '#7C3AED',
    fredericia: '#2563EB',
  },
};

export const DEFAULT_VISIBILITY: VisibilityConfig = {
  visDagsoverblik: true,
  visMaanedsoverblik: true,
  automatiskRotation: true,
  rotationsIntervalSekunder: 60,
  visSupplerendeTidspunkt: false,
  visSupplerendeKanal: false,
  visSupplerendeKapacitetAfvisninger: false,
  visSupplerendeTelefoni: false,

  dagsNyeLeads: true,
  dagsKontaktet: true,
  dagsOpkaldsforsog: true,
  dagsBookedeForundersogelser: true,
  dagsOpkaldVsBooket: true,
  dagsRingerunde: true,
  dagsLeadStatus: true,
  dagsWeekendInfo: true,
  dagsAfvisningsaarsager: true,
  dagsAfdelingstabel: true,
  dagsMedarbejdere: false,

  maanedYdelserModMaal: true,
  maanedSamletMaal: true,
  maanedAfdelingerModMaal: true,
  maanedAfdelingsforklaring: true,
  maanedMedarbejdere: false,
  maanedStatusFarver: true,
  maanedBookingkapacitet: false,
  maanedAfvisningsaarsager: false,
};

export const DEFAULT_SHARED_SETTINGS: SharedDashboardSettings = {
  targets: DEFAULT_TARGETS,
  visibility: DEFAULT_VISIBILITY,
  presentationFilters: { ...DEFAULT_ADMIN_FILTERS },
  changeLog: [],
};

export const AVAILABLE_DEMO_DATES = [
  { id: '2026-11-06', label: 'Fre 6. nov 2026', shortWeekday: 'Fre', fullName: 'Fredag 6. november 2026' },
  { id: '2026-11-05', label: 'Tor 5. nov 2026', shortWeekday: 'Tor', fullName: 'Torsdag 5. november 2026' },
  { id: '2026-11-04', label: 'Ons 4. nov 2026', shortWeekday: 'Ons', fullName: 'Onsdag 4. november 2026' },
  { id: '2026-11-03', label: 'Tir 3. nov 2026', shortWeekday: 'Tir', fullName: 'Tirsdag 3. november 2026' },
  { id: '2026-11-02', label: 'Man 2. nov 2026 (weekend)', shortWeekday: 'Man', fullName: 'Mandag 2. november 2026' },
];

export const AVAILABLE_DEMO_MONTHS = [
  { id: '2026-11', label: 'november 2026' },
  { id: '2026-10', label: 'oktober 2026' },
];

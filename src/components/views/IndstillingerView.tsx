import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import {
  AVAILABLE_DEMO_DATES,
  AVAILABLE_DEMO_MONTHS,
  CHANNELS,
  DEFAULT_ADMIN_FILTERS,
  DEPARTMENTS,
  SELLERS,
  SERVICES,
} from '../../data/referenceConfig';
import type {
  ChannelId,
  DepartmentId,
  FilterState,
  SellerName,
  ServiceId,
  SettingsTabId,
  SharedDashboardSettings,
  VisibilityConfig,
} from '../../types/dashboard';
import {
  computeThresholdBoundary,
  getDepartmentTargetSumWarning,
  getMonthTargets,
  isDefaultScope,
  validateThresholdRule,
} from '../../utils/calculations';

interface IndstillingerViewProps {
  settings: SharedDashboardSettings;
  onUpdateSettings: (
    updater: (prev: SharedDashboardSettings) => SharedDashboardSettings,
  ) => void;
  onResetDefaults: () => void;
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  hint?: string;
}

function ToggleRow({ label, checked, onChange, hint }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <span className="block text-[12px] text-[#1E2440]">{label}</span>
        {hint && (
          <span className="block text-[10.5px] text-[#647087]">{hint}</span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[18px] w-[34px] shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#16165A] ${
          checked ? 'bg-[#4349C2]' : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-[17px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </div>
  );
}

function nowTimestamp(): string {
  const d = new Date();
  return d.toLocaleTimeString('da-DK', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function capitalizeFirst(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function IndstillingerView({
  settings,
  onUpdateSettings,
  onResetDefaults,
}: IndstillingerViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('maal_farver');
  const [editMonth, setEditMonth] = useState<string>('2026-11');
  const [showChangeLog, setShowChangeLog] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const { targets, visibility, presentationFilters, changeLog } = settings;
  const monthTargets = getMonthTargets(targets, editMonth);
  const editMonthLabel =
    AVAILABLE_DEMO_MONTHS.find((m) => m.id === editMonth)?.label ?? editMonth;
  const deptWarning = getDepartmentTargetSumWarning(targets, editMonth);

  const setToggle = (key: keyof VisibilityConfig, value: boolean) => {
    onUpdateSettings((prev) => ({
      ...prev,
      visibility: {
        ...prev.visibility,
        [key]: value,
      },
    }));
  };

  const updateServiceTarget = (serviceId: ServiceId, rawValue: string) => {
    const parsed = Number(rawValue);
    if (Number.isNaN(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
      setValidationError('Mål skal være et ikke-negativt heltal.');
      return;
    }
    setValidationError(null);
    onUpdateSettings((prev) => {
      const currentMonthTargets = getMonthTargets(prev.targets, editMonth);
      const oldVal = currentMonthTargets.monthlyByService[serviceId];
      if (oldVal === parsed) return prev;
      const svcLabel =
        SERVICES.find((s) => s.id === serviceId)?.label ?? serviceId;
      return {
        ...prev,
        targets: {
          ...prev.targets,
          targetsByMonth: {
            ...prev.targets.targetsByMonth,
            [editMonth]: {
              ...currentMonthTargets,
              monthlyByService: {
                ...currentMonthTargets.monthlyByService,
                [serviceId]: parsed,
              },
            },
          },
        },
        changeLog: [
          {
            id: `${Date.now()}-${serviceId}`,
            timestamp: nowTimestamp(),
            fieldLabel: `Månedsmål (${editMonthLabel}) · ${svcLabel}`,
            previousValue: String(oldVal),
            newValue: String(parsed),
          },
          ...prev.changeLog,
        ].slice(0, 12),
      };
    });
  };

  const updateServiceThreshold = (
    serviceId: ServiceId,
    field: 'greenFrom' | 'yellowFrom',
    rawValue: string,
  ) => {
    const parsed = Number(rawValue);
    const current = targets.serviceThresholds[serviceId];
    const nextRule = { ...current, [field]: parsed };
    const err = validateThresholdRule(nextRule);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    onUpdateSettings((prev) => ({
      ...prev,
      targets: {
        ...prev.targets,
        serviceThresholds: {
          ...prev.targets.serviceThresholds,
          [serviceId]: nextRule,
        },
      },
    }));
  };

  const updateDailyTarget = (
    key: 'nyeLeadsKontaktet' | 'booketInd',
    label: string,
    rawValue: string,
  ) => {
    const parsed = Number(rawValue);
    if (Number.isNaN(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
      setValidationError('Dagsmål skal være et ikke-negativt heltal.');
      return;
    }
    setValidationError(null);
    onUpdateSettings((prev) => {
      const oldVal = prev.targets.daily[key];
      if (oldVal === parsed) return prev;
      return {
        ...prev,
        targets: {
          ...prev.targets,
          daily: {
            ...prev.targets.daily,
            [key]: parsed,
          },
        },
        changeLog: [
          {
            id: `${Date.now()}-${key}`,
            timestamp: nowTimestamp(),
            fieldLabel: `Dagsmål · ${label}`,
            previousValue: String(oldVal),
            newValue: String(parsed),
          },
          ...prev.changeLog,
        ].slice(0, 12),
      };
    });
  };

  const updateDefaultThreshold = (
    field: 'greenFrom' | 'yellowFrom',
    rawValue: string,
  ) => {
    const parsed = Number(rawValue);
    const nextRule = { ...targets.defaultThresholds, [field]: parsed };
    const err = validateThresholdRule(nextRule);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    onUpdateSettings((prev) => ({
      ...prev,
      targets: {
        ...prev.targets,
        defaultThresholds: nextRule,
      },
    }));
  };

  const updateDepartmentTarget = (deptId: DepartmentId, rawValue: string) => {
    if (rawValue.trim() === '') {
      setValidationError(null);
      onUpdateSettings((prev) => {
        const currentMonthTargets = getMonthTargets(prev.targets, editMonth);
        return {
          ...prev,
          targets: {
            ...prev.targets,
            targetsByMonth: {
              ...prev.targets.targetsByMonth,
              [editMonth]: {
                ...currentMonthTargets,
                monthlyByDepartment: {
                  ...currentMonthTargets.monthlyByDepartment,
                  [deptId]: null,
                },
              },
            },
          },
        };
      });
      return;
    }
    const parsed = Number(rawValue);
    if (Number.isNaN(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
      setValidationError('Afdelingsmål skal være et ikke-negativt heltal.');
      return;
    }
    setValidationError(null);
    onUpdateSettings((prev) => {
      const currentMonthTargets = getMonthTargets(prev.targets, editMonth);
      const oldVal = currentMonthTargets.monthlyByDepartment[deptId];
      if (oldVal === parsed) return prev;
      const deptName =
        DEPARTMENTS.find((d) => d.id === deptId)?.name ?? deptId;
      return {
        ...prev,
        targets: {
          ...prev.targets,
          targetsByMonth: {
            ...prev.targets.targetsByMonth,
            [editMonth]: {
              ...currentMonthTargets,
              monthlyByDepartment: {
                ...currentMonthTargets.monthlyByDepartment,
                [deptId]: parsed,
              },
            },
          },
        },
        changeLog: [
          {
            id: `${Date.now()}-${deptId}`,
            timestamp: nowTimestamp(),
            fieldLabel: `Afdelingsmål (${editMonthLabel}) · ${deptName}`,
            previousValue: oldVal === null ? 'Ikke sat' : String(oldVal),
            newValue: String(parsed),
          },
          ...prev.changeLog,
        ].slice(0, 12),
      };
    });
  };

  const updateDepartmentThreshold = (
    deptId: DepartmentId,
    field: 'greenFrom' | 'yellowFrom',
    rawValue: string,
  ) => {
    const parsed = Number(rawValue);
    const current = targets.departmentThresholds[deptId];
    const nextRule = { ...current, [field]: parsed };
    const err = validateThresholdRule(nextRule);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    onUpdateSettings((prev) => ({
      ...prev,
      targets: {
        ...prev.targets,
        departmentThresholds: {
          ...prev.targets.departmentThresholds,
          [deptId]: nextRule,
        },
      },
    }));
  };

  const updateDepartmentColor = (deptId: DepartmentId, color: string) => {
    onUpdateSettings((prev) => ({
      ...prev,
      targets: {
        ...prev.targets,
        departmentColors: {
          ...prev.targets.departmentColors,
          [deptId]: color,
        },
      },
    }));
  };

  const updatePresentationFilters = (nextFilters: FilterState) => {
    onUpdateSettings((prev) => ({
      ...prev,
      presentationFilters: nextFilters,
    }));
  };

  const tabs: { id: SettingsTabId; label: string }[] = [
    { id: 'maal_farver', label: 'Mål og farver' },
    { id: 'storskaerm', label: 'Storskærm' },
    { id: 'afdelinger', label: 'Afdelinger' },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Settings Sub-tabs + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E6F0] bg-white px-3 py-2">
        <div className="flex flex-wrap items-center gap-1" role="tablist">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#16165A] ${
                  active
                    ? 'bg-[#16165A] text-white'
                    : 'text-[#5E6780] hover:bg-[#F1F3F9] hover:text-[#16165A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setValidationError(null);
            onResetDefaults();
          }}
          className="rounded border border-[#D0D5E4] bg-[#FAFBFD] px-3 py-1.5 text-[11.5px] font-semibold text-[#16165A] hover:bg-[#EDF0F8] focus-visible:outline-2 focus-visible:outline-[#16165A]"
        >
          Gendan standardværdier
        </button>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-md border border-[#D9463E]/30 bg-[#FEF2F2] px-3 py-2 text-[12px] font-medium text-[#991B1B]"
        >
          {validationError}
        </div>
      )}

      {/* TAB 1: MÅL OG FARVER */}
      {activeTab === 'maal_farver' && (
        <section aria-labelledby="tab-maal-heading" className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="tab-maal-heading"
                className="text-[15.5px] font-bold text-[#16165A]"
              >
                Mål og farver
              </h2>
              <p className="text-[11.5px] text-[#5E6780]">
                Målene sættes manuelt pr. måned og styrer statusfarverne (grøn, gul og rød). Ændringer opdaterer både administration og storskærm med det samme.
              </p>
            </div>

            <label className="inline-flex items-center gap-1.5 rounded border border-[#CBD3E6] bg-white px-2.5 py-1 text-[12px] text-[#16165A]">
              <span className="text-[#5E6780]">Måned for målsætning:</span>
              <select
                aria-label="Vælg måned for målsætning"
                value={editMonth}
                onChange={(e) => setEditMonth(e.target.value)}
                className="cursor-pointer bg-transparent font-semibold text-[#16165A] focus:outline-none"
              >
                {AVAILABLE_DEMO_MONTHS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            {/* MÅNEDSMÅL PR. MÅNED */}
            <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
              <h3 className="mb-2 text-[12px] font-bold text-[#16165A]">
                Månedsmål · {capitalizeFirst(editMonthLabel)}
              </h3>
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                    <th className="py-1 font-medium">Ydelse</th>
                    <th className="w-20 py-1 text-center font-medium">Mål</th>
                    <th className="w-24 py-1 text-center font-medium">
                      Grøn fra (%)
                    </th>
                    <th className="w-24 py-1 text-center font-medium">
                      Gul fra (%)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F7]">
                  {SERVICES.map((svc) => {
                    const goal = monthTargets.monthlyByService[svc.id];
                    const rule = targets.serviceThresholds[svc.id];
                    const greenNum = computeThresholdBoundary(
                      goal,
                      rule.greenFrom,
                    );
                    const yellowNum = computeThresholdBoundary(
                      goal,
                      rule.yellowFrom,
                    );
                    return (
                      <tr key={svc.id}>
                        <td className="py-1.5 pr-2 font-medium text-[#1E2440]">
                          {svc.label}
                        </td>
                        <td className="py-1.5 text-center">
                          <input
                            type="number"
                            min={0}
                            step={1}
                            aria-label={`Månedsmål for ${svc.label} (${editMonthLabel})`}
                            value={goal}
                            onChange={(e) =>
                              updateServiceTarget(svc.id, e.target.value)
                            }
                            className="w-16 rounded border border-[#CBD3E6] px-2 py-0.5 text-center font-semibold text-[#16165A] tabular-nums focus:border-[#16165A] focus:outline-none"
                          />
                        </td>
                        <td className="py-1.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={200}
                              aria-label={`Grøn grænse procent for ${svc.label}`}
                              value={rule.greenFrom}
                              onChange={(e) =>
                                updateServiceThreshold(
                                  svc.id,
                                  'greenFrom',
                                  e.target.value,
                                )
                              }
                              className="w-11 rounded border border-[#E2E6F0] px-1 py-0.5 text-center text-[11px] text-[#16165A] tabular-nums"
                            />
                            <span className="text-[11px] text-[#647087] tabular-nums">
                              ({greenNum})
                            </span>
                          </div>
                        </td>
                        <td className="py-1.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={200}
                              aria-label={`Gul grænse procent for ${svc.label}`}
                              value={rule.yellowFrom}
                              onChange={(e) =>
                                updateServiceThreshold(
                                  svc.id,
                                  'yellowFrom',
                                  e.target.value,
                                )
                              }
                              className="w-11 rounded border border-[#E2E6F0] px-1 py-0.5 text-center text-[11px] text-[#16165A] tabular-nums"
                            />
                            <span className="text-[11px] text-[#647087] tabular-nums">
                              ({yellowNum})
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="border-t border-[#CBD3E6] font-bold text-[#16165A]">
                    <td className="py-1.5">Samlet</td>
                    <td className="py-1.5 text-center tabular-nums">
                      {deptWarning.overallTarget}
                    </td>
                    <td className="py-1.5 text-center text-[11px] font-semibold text-[#5E6780] tabular-nums">
                      {computeThresholdBoundary(
                        deptWarning.overallTarget,
                        targets.defaultThresholds.greenFrom,
                      )}
                    </td>
                    <td className="py-1.5 text-center text-[11px] font-semibold text-[#5E6780] tabular-nums">
                      {computeThresholdBoundary(
                        deptWarning.overallTarget,
                        targets.defaultThresholds.yellowFrom,
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>

              {deptWarning.mismatch && (
                <div
                  role="status"
                  className="mt-2.5 rounded-md border border-[#E5A910] bg-[#FEF8E7] px-3 py-2 text-[11.5px] font-semibold text-[#7C4D00]"
                >
                  Bemærk: Afdelingsmålene for {editMonthLabel} summer til{' '}
                  {deptWarning.departmentSum}, mens samlet ydelsemål er{' '}
                  {deptWarning.overallTarget}. Tilpas evt. under fanen Afdelinger.
                </div>
              )}
            </div>

            {/* DAGSMÅL · PR. HVERDAG */}
            <div className="flex flex-col gap-3.5">
              <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
                <h3 className="mb-2 text-[12px] font-bold text-[#16165A]">
                  Dagsmål · pr. hverdag
                </h3>
                <table className="w-full border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                      <th className="py-1 font-medium">Nøgletal</th>
                      <th className="w-20 py-1 text-center font-medium">Mål</th>
                      <th className="w-24 py-1 text-center font-medium">
                        Grøn fra
                      </th>
                      <th className="w-24 py-1 text-center font-medium">
                        Gul fra
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F7]">
                    <tr>
                      <td className="py-1.5 font-medium text-[#1E2440]">
                        Kontaktede nye leads
                      </td>
                      <td className="py-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label="Dagsmål for kontaktede nye leads"
                          value={targets.daily.nyeLeadsKontaktet}
                          onChange={(e) =>
                            updateDailyTarget(
                              'nyeLeadsKontaktet',
                              'Kontaktede nye leads',
                              e.target.value,
                            )
                          }
                          className="w-16 rounded border border-[#CBD3E6] px-2 py-0.5 text-center font-semibold text-[#16165A] tabular-nums focus:border-[#16165A] focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 text-center text-[11.5px] text-[#5E6780] tabular-nums">
                        {computeThresholdBoundary(
                          targets.daily.nyeLeadsKontaktet,
                          targets.defaultThresholds.greenFrom,
                        )}
                      </td>
                      <td className="py-1.5 text-center text-[11.5px] text-[#5E6780] tabular-nums">
                        {computeThresholdBoundary(
                          targets.daily.nyeLeadsKontaktet,
                          targets.defaultThresholds.yellowFrom,
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 font-medium text-[#1E2440]">
                        Bookede forundersøgelser
                      </td>
                      <td className="py-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label="Dagsmål for bookede forundersøgelser"
                          value={targets.daily.booketInd}
                          onChange={(e) =>
                            updateDailyTarget(
                              'booketInd',
                              'Bookede forundersøgelser',
                              e.target.value,
                            )
                          }
                          className="w-16 rounded border border-[#CBD3E6] px-2 py-0.5 text-center font-semibold text-[#16165A] tabular-nums focus:border-[#16165A] focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 text-center text-[11.5px] text-[#5E6780] tabular-nums">
                        {computeThresholdBoundary(
                          targets.daily.booketInd,
                          targets.defaultThresholds.greenFrom,
                        )}
                      </td>
                      <td className="py-1.5 text-center text-[11.5px] text-[#5E6780] tabular-nums">
                        {computeThresholdBoundary(
                          targets.daily.booketInd,
                          targets.defaultThresholds.yellowFrom,
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-[#EEF1F7] pt-2 text-[11.5px] text-[#5E6780]">
                  <span>Standardgrænser (%):</span>
                  <label className="inline-flex items-center gap-1">
                    <span>Grøn fra</span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      aria-label="Standard grøn grænse procent"
                      value={targets.defaultThresholds.greenFrom}
                      onChange={(e) =>
                        updateDefaultThreshold('greenFrom', e.target.value)
                      }
                      className="w-12 rounded border border-[#CBD3E6] px-1.5 py-0.5 text-center font-semibold text-[#16165A] tabular-nums"
                    />
                    <span>%</span>
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <span>Gul fra</span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      aria-label="Standard gul grænse procent"
                      value={targets.defaultThresholds.yellowFrom}
                      onChange={(e) =>
                        updateDefaultThreshold('yellowFrom', e.target.value)
                      }
                      className="w-12 rounded border border-[#CBD3E6] px-1.5 py-0.5 text-center font-semibold text-[#16165A] tabular-nums"
                    />
                    <span>%</span>
                  </label>
                </div>
              </div>

              {/* REGLER FOR FARVER */}
              <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
                <h3 className="mb-1.5 text-[12px] font-bold text-[#16165A]">
                  Regler for farver
                </h3>
                <ul className="list-disc space-y-1 pl-4 text-[11.5px] text-[#3B4259]">
                  <li>
                    Procentværdien beregnes på det faktiske procenttal (booket delt med målet) og vurderes mod de valgte grænser som{' '}
                    <strong>grøn</strong>,{' '}
                    <strong>gul</strong> eller{' '}
                    <strong>rød</strong>.
                  </li>
                  <li>
                    Ved 100 % eller derover vises betegnelsen{' '}
                    <strong>Mål nået</strong>.
                  </li>
                  <li>
                    Mål kan sættes pr. måned, ydelse og afdeling. Ændringer gemmes lokalt i browseren og slår igennem på storskærmen med det samme.
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Compact Collapsible Change Log */}
          <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[12px] font-bold text-[#16165A]">
                Seneste målændringer (lokalt)
              </h3>
              <button
                type="button"
                aria-expanded={showChangeLog}
                onClick={() => setShowChangeLog((v) => !v)}
                className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2.5 py-1 text-[11px] font-semibold text-[#16165A] hover:bg-[#EDF0F8]"
              >
                {showChangeLog ? (
                  <>
                    Skjul historik ({changeLog.length})
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    Vis historik ({changeLog.length})
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>

            {showChangeLog && (
              <div className="mt-2 border-t border-[#EEF1F7] pt-2">
                {changeLog.length === 0 ? (
                  <p className="text-[11.5px] text-[#7A8299]">
                    Ingen ændringer registreret endnu i denne browser.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EEF1F7] text-[11.5px]">
                    {changeLog.slice(0, 8).map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2 py-1"
                      >
                        <span className="truncate text-[#1E2440]">
                          {entry.fieldLabel}:{' '}
                          <span className="text-[#7A8299]">
                            {entry.previousValue}
                          </span>{' '}
                          →{' '}
                          <strong className="text-[#16165A]">
                            {entry.newValue}
                          </strong>
                        </span>
                        <span className="shrink-0 text-[10.5px] text-[#7A8299] tabular-nums">
                          kl. {entry.timestamp}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: STORSKÆRM */}
      {activeTab === 'storskaerm' && (
        <section aria-labelledby="tab-storskaerm-heading">
          <div className="mb-2.5">
            <h2
              id="tab-storskaerm-heading"
              className="text-[15.5px] font-bold text-[#16165A]"
            >
              Storskærmsindstillinger
            </h2>
            <p className="text-[11.5px] text-[#5E6780]">
              Styrer hvad der vises på storskærmen, og hvordan visningerne roterer. Alle statistikker forbliver tilgængelige i administrationen.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            {/* Left Column: Visninger og rotation + Dagsoverblik på storskærm */}
            <div className="flex flex-col gap-3.5">
              <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
                <h3 className="mb-1.5 text-[12px] font-bold text-[#16165A]">
                  Visninger og rotation
                </h3>
                <div className="divide-y divide-[#EEF1F7]">
                  <ToggleRow
                    label="Vis dagsoverblik"
                    checked={visibility.visDagsoverblik}
                    onChange={(v) => setToggle('visDagsoverblik', v)}
                  />
                  <ToggleRow
                    label="Vis månedsoverblik"
                    checked={visibility.visMaanedsoverblik}
                    onChange={(v) => setToggle('visMaanedsoverblik', v)}
                  />
                  <ToggleRow
                    label="Skift automatisk mellem visninger"
                    checked={visibility.automatiskRotation}
                    onChange={(v) => setToggle('automatiskRotation', v)}
                  />
                  <div className="flex items-center justify-between gap-3 py-1.5">
                    <span className="text-[12px] text-[#1E2440]">
                      Skift visning hvert
                    </span>
                    <select
                      aria-label="Skift visning hvert"
                      value={visibility.rotationsIntervalSekunder}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          visibility: {
                            ...prev.visibility,
                            rotationsIntervalSekunder: Number(e.target.value) as
                              | 60
                              | 120
                              | 300
                              | 600,
                          },
                        }))
                      }
                      className="rounded border border-[#CBD3E6] bg-[#FAFBFD] px-2 py-1 text-[11.5px] font-semibold text-[#16165A] focus:outline-none"
                    >
                      <option value={60}>1 minut (60 sek.)</option>
                      <option value={120}>2 minutter</option>
                      <option value={300}>5 minutter</option>
                      <option value={600}>10 minutter</option>
                    </select>
                  </div>
                  <ToggleRow
                    label="Flest opnåede kontakter (varmekort)"
                    checked={visibility.visSupplerendeTidspunkt}
                    onChange={(v) => setToggle('visSupplerendeTidspunkt', v)}
                  />
                  <ToggleRow
                    label="Bookinger fordelt på kanal"
                    checked={visibility.visSupplerendeKanal}
                    onChange={(v) => setToggle('visSupplerendeKanal', v)}
                  />
                  <ToggleRow
                    label="Bookingkapacitet og afvisningsårsager"
                    checked={visibility.visSupplerendeKapacitetAfvisninger}
                    onChange={(v) =>
                      setToggle('visSupplerendeKapacitetAfvisninger', v)
                    }
                  />
                  <ToggleRow
                    label="Telefoni · i dag"
                    checked={visibility.visSupplerendeTelefoni}
                    onChange={(v) => setToggle('visSupplerendeTelefoni', v)}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
                <h3 className="mb-1.5 text-[12px] font-bold text-[#16165A]">
                  Dagsoverblik på storskærm
                </h3>
                <div className="divide-y divide-[#EEF1F7]">
                  <ToggleRow
                    label="Nye leads i dag"
                    checked={visibility.dagsNyeLeads}
                    onChange={(v) => setToggle('dagsNyeLeads', v)}
                  />
                  <ToggleRow
                    label="Kontaktede nye leads"
                    checked={visibility.dagsKontaktet}
                    onChange={(v) => setToggle('dagsKontaktet', v)}
                  />
                  <ToggleRow
                    label="Opkaldsforsøg"
                    checked={visibility.dagsOpkaldsforsog}
                    onChange={(v) => setToggle('dagsOpkaldsforsog', v)}
                  />
                  <ToggleRow
                    label="Bookede forundersøgelser"
                    checked={visibility.dagsBookedeForundersogelser}
                    onChange={(v) =>
                      setToggle('dagsBookedeForundersogelser', v)
                    }
                  />
                  <ToggleRow
                    label="Opkaldsforsøg vs. bookede forundersøgelser (de sidste 5 dage)"
                    checked={visibility.dagsOpkaldVsBooket}
                    onChange={(v) => setToggle('dagsOpkaldVsBooket', v)}
                  />
                  <ToggleRow
                    label="Status på nye leads"
                    checked={visibility.dagsLeadStatus}
                    onChange={(v) => setToggle('dagsLeadStatus', v)}
                  />
                  <ToggleRow
                    label="Ringerunde – leads uden booking"
                    checked={visibility.dagsRingerunde}
                    onChange={(v) => setToggle('dagsRingerunde', v)}
                  />
                  <ToggleRow
                    label="Afvisningsårsager"
                    checked={visibility.dagsAfvisningsaarsager}
                    onChange={(v) => setToggle('dagsAfvisningsaarsager', v)}
                  />
                  <ToggleRow
                    label="Forundersøgelser pr. afdeling"
                    checked={visibility.dagsAfdelingstabel}
                    onChange={(v) => setToggle('dagsAfdelingstabel', v)}
                  />
                  <ToggleRow
                    label="Medarbejderaktivitet (navne)"
                    hint="Slået fra på storskærm som standard af hensyn til visning i fællesrum."
                    checked={visibility.dagsMedarbejdere}
                    onChange={(v) => setToggle('dagsMedarbejdere', v)}
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Månedsoverblik på storskærm + Filtre på storskærmen */}
            <div className="flex flex-col gap-3.5">
              <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
                <h3 className="mb-1.5 text-[12px] font-bold text-[#16165A]">
                  Månedsoverblik på storskærm
                </h3>
                <div className="divide-y divide-[#EEF1F7]">
                  <ToggleRow
                    label="Ydelser mod mål"
                    checked={visibility.maanedYdelserModMaal}
                    onChange={(v) => setToggle('maanedYdelserModMaal', v)}
                  />
                  <ToggleRow
                    label="Samlet målsætning"
                    checked={visibility.maanedSamletMaal}
                    onChange={(v) => setToggle('maanedSamletMaal', v)}
                  />
                  <ToggleRow
                    label="Booket mod mål, fordelt på afdeling"
                    checked={visibility.maanedAfdelingerModMaal}
                    onChange={(v) => setToggle('maanedAfdelingerModMaal', v)}
                  />
                  <ToggleRow
                    label="Afdelingsforklaring og resterende til målet"
                    checked={visibility.maanedAfdelingsforklaring}
                    onChange={(v) => setToggle('maanedAfdelingsforklaring', v)}
                  />
                  <ToggleRow
                    label="Bookinger pr. medarbejder (navne)"
                    hint="Slået fra på storskærm som standard; vises altid i administrationen."
                    checked={visibility.maanedMedarbejdere}
                    onChange={(v) => setToggle('maanedMedarbejdere', v)}
                  />
                  <ToggleRow
                    label="Statusfarver (grøn, gul og rød)"
                    checked={visibility.maanedStatusFarver}
                    onChange={(v) => setToggle('maanedStatusFarver', v)}
                  />
                  <ToggleRow
                    label="Bookingkapacitet (tilvalg på månedsside)"
                    checked={visibility.maanedBookingkapacitet}
                    onChange={(v) => setToggle('maanedBookingkapacitet', v)}
                  />
                  <ToggleRow
                    label="Afvisningsårsager (tilvalg på månedsside)"
                    checked={visibility.maanedAfvisningsaarsager}
                    onChange={(v) => setToggle('maanedAfvisningsaarsager', v)}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-[12px] font-bold text-[#16165A]">
                    Filtre på storskærmen
                  </h3>
                  {!isDefaultScope(presentationFilters) && (
                    <button
                      type="button"
                      onClick={() =>
                        updatePresentationFilters({ ...DEFAULT_ADMIN_FILTERS })
                      }
                      className="rounded border border-[#D0D5E4] bg-[#F4F6FB] px-2 py-0.5 text-[11px] font-medium text-[#16165A] hover:bg-[#E7EBF6]"
                    >
                      Nulstil til alle
                    </button>
                  )}
                </div>
                <p className="mb-2.5 text-[11px] text-[#5E6780]">
                  Disse filtre gælder kun storskærmsfanen og påvirkes ikke af den daglige filtrering i administrationen.
                </p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex flex-col gap-0.5 text-[11px] text-[#5E6780]">
                    <span>Ydelse (storskærm)</span>
                    <select
                      aria-label="Storskærm filter for ydelse"
                      value={presentationFilters.ydelse}
                      onChange={(e) =>
                        updatePresentationFilters({
                          ...presentationFilters,
                          ydelse: e.target.value as ServiceId | 'alle',
                        })
                      }
                      className="rounded border border-[#CBD3E6] bg-[#FAFBFD] px-2 py-1 text-[12px] font-medium text-[#16165A]"
                    >
                      <option value="alle">Alle</option>
                      {SERVICES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-[#5E6780]">
                    <span>Kanal (storskærm)</span>
                    <select
                      aria-label="Storskærm filter for kanal"
                      value={presentationFilters.kanal}
                      onChange={(e) =>
                        updatePresentationFilters({
                          ...presentationFilters,
                          kanal: e.target.value as ChannelId | 'alle',
                        })
                      }
                      className="rounded border border-[#CBD3E6] bg-[#FAFBFD] px-2 py-1 text-[12px] font-medium text-[#16165A]"
                    >
                      <option value="alle">Alle</option>
                      {CHANNELS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-[#5E6780]">
                    <span>Afdeling (storskærm)</span>
                    <select
                      aria-label="Storskærm filter for afdeling"
                      value={presentationFilters.afdeling}
                      onChange={(e) =>
                        updatePresentationFilters({
                          ...presentationFilters,
                          afdeling: e.target.value as DepartmentId | 'alle',
                        })
                      }
                      className="rounded border border-[#CBD3E6] bg-[#FAFBFD] px-2 py-1 text-[12px] font-medium text-[#16165A]"
                    >
                      <option value="alle">Alle</option>
                      {DEPARTMENTS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-[#5E6780]">
                    <span>Medarbejder (storskærm)</span>
                    <select
                      aria-label="Storskærm filter for medarbejder"
                      value={presentationFilters.medarbejder}
                      onChange={(e) =>
                        updatePresentationFilters({
                          ...presentationFilters,
                          medarbejder: e.target.value as SellerName | 'alle',
                        })
                      }
                      className="rounded border border-[#CBD3E6] bg-[#FAFBFD] px-2 py-1 text-[12px] font-medium text-[#16165A]"
                    >
                      <option value="alle">Alle</option>
                      {SELLERS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-[#5E6780]">
                    <span>Dato for dagsoverblik</span>
                    <select
                      aria-label="Dato for dagsoverblik"
                      value={presentationFilters.dato}
                      onChange={(e) =>
                        updatePresentationFilters({
                          ...presentationFilters,
                          dato: e.target.value,
                        })
                      }
                      className="rounded border border-[#CBD3E6] bg-[#FAFBFD] px-2 py-1 text-[12px] font-medium text-[#16165A]"
                    >
                      {AVAILABLE_DEMO_DATES.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5 text-[11px] text-[#5E6780]">
                    <span>Periode for månedsoverblik</span>
                    <select
                      aria-label="Periode for månedsoverblik"
                      value={presentationFilters.maaned}
                      onChange={(e) =>
                        updatePresentationFilters({
                          ...presentationFilters,
                          maaned: e.target.value,
                        })
                      }
                      className="rounded border border-[#CBD3E6] bg-[#FAFBFD] px-2 py-1 text-[12px] font-medium text-[#16165A]"
                    >
                      {AVAILABLE_DEMO_MONTHS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: AFDELINGER */}
      {activeTab === 'afdelinger' && (
        <section aria-labelledby="tab-afdelinger-heading" className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="tab-afdelinger-heading"
                className="text-[15.5px] font-bold text-[#16165A]"
              >
                Afdelinger · farver, grænser og månedsmål
              </h2>
              <p className="text-[11.5px] text-[#5E6780]">
                Administrer afdelingsfarver, grænseværdier og afdelingsspecifikke månedsmål. Holstebro og Fredericia er klargjort uden demotal.
              </p>
            </div>

            <label className="inline-flex items-center gap-1.5 rounded border border-[#CBD3E6] bg-white px-2.5 py-1 text-[12px] text-[#16165A]">
              <span className="text-[#5E6780]">Måned:</span>
              <select
                aria-label="Vælg måned for afdelingsmål"
                value={editMonth}
                onChange={(e) => setEditMonth(e.target.value)}
                className="cursor-pointer bg-transparent font-semibold text-[#16165A] focus:outline-none"
              >
                {AVAILABLE_DEMO_MONTHS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
            <h3 className="mb-2 text-[12px] font-bold text-[#16165A]">
              Afdelingsmål · {capitalizeFirst(editMonthLabel)}
            </h3>
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                  <th className="py-1.5 font-medium">Afdeling</th>
                  <th className="py-1.5 font-medium">Farve</th>
                  <th className="w-28 py-1.5 text-center font-medium">
                    Grøn / Gul (%)
                  </th>
                  <th className="w-24 py-1.5 text-right font-medium">Mål</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F7]">
                {DEPARTMENTS.map((dept) => {
                  const color = targets.departmentColors[dept.id] ?? dept.color;
                  const goal = monthTargets.monthlyByDepartment[dept.id];
                  const rule = targets.departmentThresholds[dept.id];
                  return (
                    <tr key={dept.id}>
                      <td className="py-1.5 font-medium text-[#1E2440]">
                        {dept.name}
                        {!dept.hasData && (
                          <span className="ml-1.5 text-[10.5px] text-[#7A8299]">
                            (Ingen data)
                          </span>
                        )}
                      </td>
                      <td className="py-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] text-[#3B4259]">
                          <input
                            type="color"
                            aria-label={`Afdelingsfarve for ${dept.name}`}
                            value={color}
                            onChange={(e) =>
                              updateDepartmentColor(dept.id, e.target.value)
                            }
                            className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                          <span>{dept.colorName}</span>
                        </label>
                      </td>
                      <td className="py-1.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={200}
                            aria-label={`Grøn grænse for ${dept.name}`}
                            value={rule.greenFrom}
                            onChange={(e) =>
                              updateDepartmentThreshold(
                                dept.id,
                                'greenFrom',
                                e.target.value,
                              )
                            }
                            className="w-11 rounded border border-[#E2E6F0] px-1 py-0.5 text-center text-[11px] tabular-nums"
                          />
                          <span className="text-[#94A3B8]">/</span>
                          <input
                            type="number"
                            min={0}
                            max={200}
                            aria-label={`Gul grænse for ${dept.name}`}
                            value={rule.yellowFrom}
                            onChange={(e) =>
                              updateDepartmentThreshold(
                                dept.id,
                                'yellowFrom',
                                e.target.value,
                              )
                            }
                            className="w-11 rounded border border-[#E2E6F0] px-1 py-0.5 text-center text-[11px] tabular-nums"
                          />
                        </div>
                      </td>
                      <td className="py-1.5 text-right">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          placeholder="Ikke sat"
                          aria-label={`Månedsmål for ${dept.name} (${editMonthLabel})`}
                          value={goal ?? ''}
                          onChange={(e) =>
                            updateDepartmentTarget(dept.id, e.target.value)
                          }
                          className="w-20 rounded border border-[#CBD3E6] px-2 py-0.5 text-right font-semibold text-[#16165A] tabular-nums placeholder:text-[10.5px] placeholder:font-normal focus:border-[#16165A] focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t border-[#CBD3E6] font-bold text-[#16165A]">
                  <td className="py-1.5" colSpan={3}>
                    I alt
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {deptWarning.departmentSum}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="mt-2 text-[10.5px] text-[#7A8299]">
              Afdelingsmålene for {editMonthLabel} bør summe til det samlede ydelsemål ({deptWarning.overallTarget}).
            </p>

            {deptWarning.mismatch && (
              <div
                role="status"
                className="mt-2 rounded-md border border-[#E5A910] bg-[#FEF8E7] px-3 py-2 text-[11.5px] font-semibold text-[#7C4D00]"
              >
                Advarsel: Afdelingsmålene for {editMonthLabel} summer til{' '}
                {deptWarning.departmentSum}, men det samlede månedsmål er{' '}
                {deptWarning.overallTarget}.
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

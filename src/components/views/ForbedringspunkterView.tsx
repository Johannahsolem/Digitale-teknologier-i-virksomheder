import {
  AlertCircle,
  ArchiveRestore,
  Download,
  FileWarning,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { DAY_INFO_LABELS, MONTHLY_SNAPSHOTS } from '../../data/demoDataset';
import { DEPARTMENT_MAP } from '../../data/referenceConfig';
import type {
  DepartmentId,
  FilterState,
  ImprovementFocusArea,
  ImprovementPoint,
  ImprovementPriority,
  ImprovementReport,
  TargetConfig,
} from '../../types/dashboard';
import { isNoDataDepartmentSelected } from '../../utils/calculations';
import { triggerCsvDownload } from '../../utils/csvExport';
import {
  buildGaiMetricsSummary,
  buildImprovementReportCsvContent,
  FOCUS_AREA_OPTIONS,
  formatFilterScopeLabel,
  normalizeImprovementCategory,
  normalizeImprovementPriority,
  useImprovementReports,
} from '../../utils/gaiReportContext';
import { TooltipInfo } from '../TooltipInfo';

interface ForbedringspunkterViewProps {
  filters: FilterState;
  targets: TargetConfig;
}

type ReportStatusFilter = 'aktive' | 'tilbagetrukne' | 'alle';

const PRIORITY_STYLES: Record<
  ImprovementPriority,
  { bar: string; badge: string }
> = {
  Høj: { bar: 'bg-[#D9463E]', badge: 'bg-[#D9463E] text-white' },
  Middel: { bar: 'bg-[#E5A910]', badge: 'bg-[#E5A910] text-[#16165A]' },
  Lav: { bar: 'bg-[#1E8E4E]', badge: 'bg-[#1E8E4E] text-white' },
};

const QUICK_WITHDRAW_REASONS = [
  'Allerede håndteret',
  'Forældet datagrundlag',
  'Forkert filterafgrænsning',
  'Ikke relevant for driften',
];

function formatDanishTimestamp(): string {
  return new Date().toLocaleString('da-DK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ForbedringspunkterView({
  filters,
  targets,
}: ForbedringspunkterViewProps) {
  const [reports, updateReports] = useImprovementReports();
  const [focusArea, setFocusArea] = useState<ImprovementFocusArea>('samlet');
  const [customInstruction, setCustomInstruction] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] =
    useState<ReportStatusFilter>('aktive');

  // Inline withdrawal states (no window.confirm/window.alert)
  const [withdrawingReportId, setWithdrawingReportId] = useState<string | null>(
    null,
  );
  const [reportWithdrawReason, setReportWithdrawReason] = useState<string>('');

  const [withdrawingPointKey, setWithdrawingPointKey] = useState<string | null>(
    null,
  );
  const [pointWithdrawReason, setPointWithdrawReason] = useState<string>('');

  const noDataDept: DepartmentId | null = isNoDataDepartmentSelected(
    filters.afdeling,
  )
    ? (filters.afdeling as DepartmentId)
    : null;

  const scopeLabel = formatFilterScopeLabel(filters);
  const dateLabel =
    DAY_INFO_LABELS[filters.dato]?.dateLabel ?? 'Fredag 6. november';
  const monthLabel =
    MONTHLY_SNAPSHOTS[filters.maaned]?.monthLabel ?? 'november 2026';

  const handleGenerateReport = async () => {
    if (noDataDept || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const metricsSummary = buildGaiMetricsSummary(filters, targets);
      const response = await fetch('/api/gai/improvement-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          focusArea,
          scopeLabel,
          customInstruction: customInstruction.trim(),
          metricsSummary,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        title?: string;
        executiveSummary?: string;
        points?: Array<{
          title?: string;
          category?: string;
          priority?: string;
          observation?: string;
          recommendation?: string;
          expectedImpact?: string;
        }>;
      };

      if (!response.ok) {
        setErrorMsg(
          data.error ??
            'Kunne ikke udtrække GAI-rapporten. Kontrollér forbindelsen og prøv igen.',
        );
        return;
      }

      const nowId = `rep-${Date.now()}`;
      const normalizedPoints: ImprovementPoint[] = (data.points ?? []).map(
        (pt, idx) => ({
          id: `${nowId}-pt-${idx + 1}`,
          title: pt.title?.trim() || `Forbedringspunkt ${idx + 1}`,
          category: normalizeImprovementCategory(pt.category ?? ''),
          priority: normalizeImprovementPriority(pt.priority ?? ''),
          observation: pt.observation?.trim() || '',
          recommendation: pt.recommendation?.trim() || '',
          expectedImpact: pt.expectedImpact?.trim() || '',
          withdrawnAt: null,
          withdrawalReason: null,
        }),
      );

      const newReport: ImprovementReport = {
        id: nowId,
        createdAt: formatDanishTimestamp(),
        title: data.title?.trim() || 'GAI-rapport over forbedringspunkter',
        focusArea,
        scopeLabel,
        dateLabel,
        monthLabel,
        executiveSummary: data.executiveSummary?.trim() || '',
        points: normalizedPoints,
        withdrawnAt: null,
        withdrawalReason: null,
      };

      updateReports((prev) => [newReport, ...prev]);
      setStatusFilter('aktive');
      setCustomInstruction('');
    } catch {
      setErrorMsg(
        'Netværksfejl ved udtrækning af GAI-rapport. Prøv venligst igen.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const confirmWithdrawReport = (reportId: string) => {
    const reason = reportWithdrawReason.trim() || 'Trukket tilbage af bruger';
    const ts = formatDanishTimestamp();
    updateReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? { ...r, withdrawnAt: ts, withdrawalReason: reason }
          : r,
      ),
    );
    setWithdrawingReportId(null);
    setReportWithdrawReason('');
  };

  const restoreReport = (reportId: string) => {
    updateReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? { ...r, withdrawnAt: null, withdrawalReason: null }
          : r,
      ),
    );
  };

  const deleteReport = (reportId: string) => {
    updateReports((prev) => prev.filter((r) => r.id !== reportId));
  };

  const confirmWithdrawPoint = (reportId: string, pointId: string) => {
    const reason = pointWithdrawReason.trim() || 'Trukket tilbage af bruger';
    const ts = formatDanishTimestamp();
    updateReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              points: r.points.map((p) =>
                p.id === pointId
                  ? { ...p, withdrawnAt: ts, withdrawalReason: reason }
                  : p,
              ),
            }
          : r,
      ),
    );
    setWithdrawingPointKey(null);
    setPointWithdrawReason('');
  };

  const restorePoint = (reportId: string, pointId: string) => {
    updateReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              points: r.points.map((p) =>
                p.id === pointId
                  ? { ...p, withdrawnAt: null, withdrawalReason: null }
                  : p,
              ),
            }
          : r,
      ),
    );
  };

  const handleExportReport = (report: ImprovementReport) => {
    const { filename, csvContent } = buildImprovementReportCsvContent(report);
    triggerCsvDownload(filename, csvContent);
  };

  const activeReportsCount = reports.filter((r) => r.withdrawnAt === null).length;
  const withdrawnReportsCount = reports.filter(
    (r) => r.withdrawnAt !== null,
  ).length;

  const visibleReports = reports.filter((r) => {
    if (statusFilter === 'aktive') return r.withdrawnAt === null;
    if (statusFilter === 'tilbagetrukne') return r.withdrawnAt !== null;
    return true;
  });

  const selectedFocusObj =
    FOCUS_AREA_OPTIONS.find((f) => f.id === focusArea) ?? FOCUS_AREA_OPTIONS[0];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Scope Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#5E6780]">
        <span>
          <strong className="font-semibold text-[#16165A]">Afgrænsning:</strong>{' '}
          {scopeLabel}
        </span>
        <span>
          {dateLabel} · {monthLabel}
        </span>
      </div>

      {/* Section 1: GAI Extraction Controls */}
      {noDataDept ? (
        <div className="rounded-lg border border-[#E2E6F0] bg-white p-6 text-center">
          <h2 className="text-[15px] font-bold text-[#16165A]">
            {DEPARTMENT_MAP[noDataDept].name} · Ingen data
          </h2>
          <p className="mt-1 text-[12.5px] text-[#5E6780]">
            Der er endnu ikke indlæst data for {DEPARTMENT_MAP[noDataDept].name}{' '}
            i demoversionen. Vælg en anden afdeling eller nulstil filtrene for
            at udtrække en GAI-rapport over forbedringspunkter.
          </p>
        </div>
      ) : (
        <section className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles
                className="h-4 w-4 text-[#E5A910]"
                aria-hidden="true"
              />
              <h2 className="text-[13px] font-bold text-[#16165A]">
                Udtræk GAI-rapport om forbedringspunkter
              </h2>
              <TooltipInfo
                label="Om GAI-rapporter"
                text="Genererer en struktureret rapport med prioriterede forbedringspunkter baseret på de aktuelle dagstal, månedsmål, konverteringer, responstider, kanaler og telefoni under de valgte filtre."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <label
                htmlFor="gai-focus-area"
                className="mb-1 block text-[11px] font-semibold text-[#5E6780]"
              >
                Fokusområde for rapportudtræk
              </label>
              <select
                id="gai-focus-area"
                value={focusArea}
                onChange={(e) =>
                  setFocusArea(e.target.value as ImprovementFocusArea)
                }
                className="w-full rounded-md border border-[#D8DCE8] bg-[#FAFBFD] px-2.5 py-2 text-[12px] font-semibold text-[#16165A] focus:border-[#16165A] focus:outline-none"
              >
                {FOCUS_AREA_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10.5px] text-[#647087]">
                {selectedFocusObj.description}
              </p>
            </div>

            <div className="lg:col-span-5">
              <label
                htmlFor="gai-custom-instruction"
                className="mb-1 block text-[11px] font-semibold text-[#5E6780]"
              >
                Supplerende fokus eller spørgsmål (valgfri)
              </label>
              <input
                id="gai-custom-instruction"
                type="text"
                maxLength={400}
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                placeholder="F.eks. fokusér på ringerundekøen eller afvisningsårsager i Aarhus"
                className="w-full rounded-md border border-[#D8DCE8] bg-[#FAFBFD] px-2.5 py-2 text-[12px] text-[#16165A] placeholder:text-[#8E96AB] focus:border-[#16165A] focus:outline-none"
              />
              <p className="mt-1 text-[10.5px] text-[#647087]">
                Analysen tager automatisk udgangspunkt i de aktive filtre ovenfor.
              </p>
            </div>

            <div className="flex items-start lg:col-span-2 lg:pt-[21px]">
              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={isGenerating}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#16165A] px-3.5 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#272770] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-[#16165A]"
              >
                {isGenerating ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    Analyserer...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Udtræk rapport
                  </>
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-md border border-[#F5C6C4] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#D9463E]"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          )}
        </section>
      )}

      {/* Section 2: Report Archive & Withdrawal Controls */}
      <section className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3.5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF1F7] pb-2.5">
          <div>
            <h2 className="text-[13px] font-bold text-[#16165A]">
              Udtrukne rapporter og tilbagetrækning
            </h2>
            <p className="text-[11px] text-[#5E6780]">
              Gennemgå udtrukne forbedringsrapporter, eksportér som CSV, eller
              træk hele rapporter og enkelte forbedringspunkter tilbage.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-1 rounded-md border border-[#E2E6F0] bg-[#FAFBFD] p-1"
            role="tablist"
            aria-label="Filtrér rapportstatus"
          >
            {(
              [
                { id: 'aktive', label: `Aktive (${activeReportsCount})` },
                {
                  id: 'tilbagetrukne',
                  label: `Tilbagetrukne (${withdrawnReportsCount})`,
                },
                { id: 'alle', label: `Alle (${reports.length})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded px-2.5 py-1 text-[11.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#16165A] ${
                    active
                      ? 'bg-[#16165A] text-white'
                      : 'text-[#5E6780] hover:bg-[#EDF0F8] hover:text-[#16165A]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {visibleReports.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#D8DCE8] bg-[#FAFBFD] px-4 py-7 text-center">
            <p className="text-[12.5px] font-semibold text-[#16165A]">
              {statusFilter === 'aktive'
                ? 'Ingen aktive GAI-rapporter endnu'
                : statusFilter === 'tilbagetrukne'
                  ? 'Ingen tilbagetrukne rapporter'
                  : 'Ingen rapporter udtrukket endnu'}
            </p>
            <p className="mt-1 text-[11.5px] text-[#647087]">
              {statusFilter === 'tilbagetrukne'
                ? 'Rapporter eller forbedringspunkter, der trækkes tilbage, vises her med begrundelse og mulighed for gendannelse.'
                : 'Klik på "Udtræk rapport" ovenfor for at generere en GAI-analyse af forbedringspunkter ud fra de aktive nøgletal.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {visibleReports.map((report) => {
              const isWithdrawn = report.withdrawnAt !== null;
              const focusLabel =
                FOCUS_AREA_OPTIONS.find((f) => f.id === report.focusArea)
                  ?.label ?? report.focusArea;
              const activePointsCount = report.points.filter(
                (p) => p.withdrawnAt === null,
              ).length;
              const isConfirmingReportWithdraw =
                withdrawingReportId === report.id;

              return (
                <article
                  key={report.id}
                  className={`rounded-lg border px-4 py-3.5 transition-colors ${
                    isWithdrawn
                      ? 'border-[#E2E6F0] bg-[#FAFBFD] opacity-85'
                      : 'border-[#D5DCEB] bg-white'
                  }`}
                >
                  {/* Report Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[14px] font-bold text-[#16165A]">
                          {report.title}
                        </h3>
                        {isWithdrawn ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E2E6F0] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#475569]">
                            <FileWarning
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Tilbagetrukket
                          </span>
                        ) : (
                          <span className="inline-block rounded-full bg-[#1E8E4E] px-2.5 py-0.5 text-[10.5px] font-semibold text-white">
                            Aktiv · {activePointsCount} af {report.points.length}{' '}
                            punkter
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#5E6780]">
                        <span>Udtrukket: {report.createdAt}</span>
                        <span>·</span>
                        <span>Fokus: {focusLabel}</span>
                        <span>·</span>
                        <span>Afgrænsning: {report.scopeLabel}</span>
                      </div>
                    </div>

                    {/* Report Actions */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleExportReport(report)}
                        className="inline-flex items-center gap-1 rounded border border-[#D0D5E4] bg-[#FAFBFD] px-2.5 py-1 text-[11.5px] font-semibold text-[#16165A] hover:bg-[#EDF0F8] focus-visible:outline-2 focus-visible:outline-[#16165A]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Eksportér CSV
                      </button>

                      {!isWithdrawn ? (
                        <button
                          type="button"
                          onClick={() => {
                            setWithdrawingReportId(
                              isConfirmingReportWithdraw ? null : report.id,
                            );
                            setReportWithdrawReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded border border-[#EFC2BF] bg-[#FEF2F2] px-2.5 py-1 text-[11.5px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-[#D9463E]"
                        >
                          <ArchiveRestore
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Træk rapport tilbage
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => restoreReport(report.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#D0D5E4] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#16165A] hover:bg-[#EDF0F8] focus-visible:outline-2 focus-visible:outline-[#16165A]"
                          >
                            <RotateCcw
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Gendan rapport
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteReport(report.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#EFC2BF] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] focus-visible:outline-2 focus-visible:outline-[#D9463E]"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Slet
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Withdrawn Report Banner */}
                  {isWithdrawn && (
                    <div className="mt-2.5 rounded-md border border-[#DCE1EE] bg-[#F1F3F9] px-3 py-2 text-[11.5px] text-[#475569]">
                      <strong className="font-semibold text-[#16165A]">
                        Rapport tilbagetrukket {report.withdrawnAt}:
                      </strong>{' '}
                      {report.withdrawalReason}
                    </div>
                  )}

                  {/* Inline Report Withdrawal Form */}
                  {isConfirmingReportWithdraw && !isWithdrawn && (
                    <div className="mt-2.5 rounded-md border border-[#F5C6C4] bg-[#FEF2F2] px-3 py-2.5">
                      <div className="text-[11.5px] font-semibold text-[#991B1B]">
                        Bekræft tilbagetrækning af hele rapporten
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {QUICK_WITHDRAW_REASONS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setReportWithdrawReason(preset)}
                            className={`rounded border px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                              reportWithdrawReason === preset
                                ? 'border-[#991B1B] bg-[#991B1B] text-white'
                                : 'border-[#EFC2BF] bg-white text-[#7F1D1D] hover:bg-[#FEE2E2]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={reportWithdrawReason}
                          onChange={(e) =>
                            setReportWithdrawReason(e.target.value)
                          }
                          placeholder="Begrundelse for tilbagetrækning (valgfri)"
                          className="min-w-[240px] flex-1 rounded border border-[#EFC2BF] bg-white px-2.5 py-1 text-[11.5px] text-[#16165A] focus:border-[#991B1B] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => confirmWithdrawReport(report.id)}
                          className="rounded bg-[#D9463E] px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-[#B91C1C]"
                        >
                          Bekræft tilbagetrækning
                        </button>
                        <button
                          type="button"
                          onClick={() => setWithdrawingReportId(null)}
                          className="rounded border border-[#D0D5E4] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#5E6780] hover:bg-[#F1F3F9]"
                        >
                          Annuller
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Executive Summary */}
                  {report.executiveSummary && (
                    <p className="mt-2.5 rounded-md border border-[#EEF1F7] bg-[#FAFBFD] px-3 py-2 text-[12px] leading-relaxed text-[#3B4259]">
                      {report.executiveSummary}
                    </p>
                  )}

                  {/* Improvement Points List */}
                  <div className="mt-3 grid grid-cols-1 gap-2.5">
                    {report.points.map((point) => {
                      const pStyle = PRIORITY_STYLES[point.priority];
                      const pointWithdrawn = point.withdrawnAt !== null;
                      const pointKey = `${report.id}::${point.id}`;
                      const isConfirmingPoint = withdrawingPointKey === pointKey;

                      return (
                        <div
                          key={point.id}
                          className={`flex items-stretch rounded-md border px-3 py-2.5 ${
                            pointWithdrawn
                              ? 'border-[#E5E8F2] bg-[#F8F9FC] opacity-75'
                              : 'border-[#E5E8F2] bg-[#FAFBFD]'
                          }`}
                        >
                          <div
                            aria-hidden="true"
                            className={`mr-3 w-[4px] shrink-0 rounded-full ${
                              pointWithdrawn ? 'bg-[#94A3B8]' : pStyle.bar
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    pointWithdrawn
                                      ? 'bg-[#E2E6F0] text-[#475569]'
                                      : pStyle.badge
                                  }`}
                                >
                                  Prioritet: {point.priority}
                                </span>
                                <span className="rounded bg-[#EDF0F8] px-2 py-0.5 text-[10.5px] font-semibold text-[#16165A]">
                                  {point.category}
                                </span>
                                <h4
                                  className={`text-[12.5px] font-bold ${
                                    pointWithdrawn
                                      ? 'text-[#647087] line-through'
                                      : 'text-[#16165A]'
                                  }`}
                                >
                                  {point.title}
                                </h4>
                              </div>

                              {!isWithdrawn && (
                                <div className="shrink-0">
                                  {!pointWithdrawn ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setWithdrawingPointKey(
                                          isConfirmingPoint ? null : pointKey,
                                        );
                                        setPointWithdrawReason('');
                                      }}
                                      className="rounded border border-[#EFC2BF] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
                                    >
                                      Træk punkt tilbage
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        restorePoint(report.id, point.id)
                                      }
                                      className="rounded border border-[#D0D5E4] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#16165A] hover:bg-[#EDF0F8]"
                                    >
                                      Gendan punkt
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {pointWithdrawn && (
                              <div className="mt-1.5 text-[11px] font-medium text-[#647087]">
                                Tilbagetrukket ({point.withdrawnAt}):{' '}
                                {point.withdrawalReason}
                              </div>
                            )}

                            {isConfirmingPoint && !pointWithdrawn && (
                              <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded border border-[#F5C6C4] bg-[#FEF2F2] px-2.5 py-2">
                                <input
                                  type="text"
                                  value={pointWithdrawReason}
                                  onChange={(e) =>
                                    setPointWithdrawReason(e.target.value)
                                  }
                                  placeholder="Begrundelse (valgfri)"
                                  className="min-w-[180px] flex-1 rounded border border-[#EFC2BF] bg-white px-2 py-1 text-[11px] text-[#16165A] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    confirmWithdrawPoint(report.id, point.id)
                                  }
                                  className="rounded bg-[#D9463E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#B91C1C]"
                                >
                                  Bekræft
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setWithdrawingPointKey(null)}
                                  className="rounded border border-[#D0D5E4] bg-white px-2 py-1 text-[11px] font-semibold text-[#5E6780]"
                                >
                                  Annuller
                                </button>
                              </div>
                            )}

                            <div className="mt-2 grid grid-cols-1 gap-2 text-[11.5px] leading-snug md:grid-cols-3">
                              <div>
                                <div className="font-semibold text-[#5E6780]">
                                  Observation
                                </div>
                                <p className="mt-0.5 text-[#1E2440]">
                                  {point.observation}
                                </p>
                              </div>
                              <div>
                                <div className="font-semibold text-[#5E6780]">
                                  Anbefalet handling
                                </div>
                                <p className="mt-0.5 text-[#1E2440]">
                                  {point.recommendation}
                                </p>
                              </div>
                              <div>
                                <div className="font-semibold text-[#5E6780]">
                                  Forventet effekt
                                </div>
                                <p className="mt-0.5 font-medium text-[#16165A]">
                                  {point.expectedImpact}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

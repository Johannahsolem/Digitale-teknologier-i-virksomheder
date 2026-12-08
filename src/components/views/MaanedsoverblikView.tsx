import { DEPARTMENT_MAP } from '../../data/referenceConfig';
import type {
  FilterState,
  PerformanceStatus,
  TargetConfig,
  VisibilityConfig,
} from '../../types/dashboard';
import {
  computeMonthlyMetrics,
  formatPerformanceBadge,
  getMonthTargets,
} from '../../utils/calculations';
import { KpiCard, statusToAccentTone } from '../KpiCard';
import { TooltipInfo } from '../TooltipInfo';

interface MaanedsoverblikViewProps {
  filters: FilterState;
  targets: TargetConfig;
  visibility: VisibilityConfig;
  isPresentation?: boolean;
}

function statusTextColor(status: PerformanceStatus | null, useColors: boolean) {
  if (!useColors || !status) return 'text-[#5E6780]';
  if (status === 'Høj målopfyldelse') return 'text-[#1E8E4E]';
  if (status === 'Moderat målopfyldelse') return 'text-[#C28604]';
  return 'text-[#D9463E]';
}

function capitalizeFirst(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function MaanedsoverblikView({
  filters,
  targets,
  visibility,
  isPresentation = false,
}: MaanedsoverblikViewProps) {
  const metrics = computeMonthlyMetrics(filters, targets);
  const monthTargets = getMonthTargets(targets, metrics.month);

  if (metrics.noDataDepartment) {
    const dept = DEPARTMENT_MAP[metrics.noDataDepartment];
    return (
      <div className="rounded-lg border border-[#E2E6F0] bg-white p-6 text-center">
        <div className="mx-auto mb-2 flex items-center justify-center gap-2">
          <span
            className="inline-block h-3 w-3 rounded-full"
            style={{
              backgroundColor:
                targets.departmentColors[dept.id] ?? dept.color,
            }}
          />
          <h2 className="text-[16px] font-bold text-[#16165A]">
            {dept.name} · Ingen data
          </h2>
        </div>
        <p className="text-[13px] text-[#5E6780]">
          Der er endnu ikke indlæst månedstal eller kapacitet for {dept.name} i
          demoversionen. Vælg en anden afdeling eller nulstil filtrene.
        </p>
      </div>
    );
  }

  const useStatusColors = visibility.maanedStatusFarver;

  const serviceKpiCards = visibility.maanedYdelserModMaal
    ? metrics.serviceCards.map((svc) => {
        const showTarget = svc.target !== null;
        const badgeText =
          showTarget && svc.percent !== null && svc.status
            ? formatPerformanceBadge(svc.percent, svc.status, svc.goalReached)
            : showTarget
              ? 'Intet mål sat'
              : 'Intet mål for valgte filtre';

        return (
          <KpiCard
            key={svc.id}
            title={svc.label}
            primaryValue={svc.booked}
            secondaryValue={showTarget ? `/ ${svc.target}` : 'booket'}
            accentTone={
              useStatusColors ? statusToAccentTone(svc.status) : 'neutral'
            }
            status={useStatusColors ? svc.status : null}
            badgeText={badgeText}
            isPresentation={isPresentation}
          />
        );
      })
    : [];

  const samletCard = visibility.maanedSamletMaal ? (
    <KpiCard
      key="samlet"
      title="Samlet"
      primaryValue={metrics.totalBooked}
      secondaryValue={
        metrics.hasApplicableTargetForSamlet
          ? `/ ${
              filters.afdeling !== 'alle' && filters.ydelse === 'alle'
                ? (monthTargets.monthlyByDepartment[filters.afdeling] ??
                  metrics.totalTarget)
                : filters.ydelse !== 'alle'
                  ? monthTargets.monthlyByService[filters.ydelse]
                  : metrics.totalTarget
            }`
          : 'booket'
      }
      accentTone={
        useStatusColors ? statusToAccentTone(metrics.totalStatus) : 'neutral'
      }
      status={useStatusColors ? metrics.totalStatus : null}
      badgeText={
        metrics.hasApplicableTargetForSamlet &&
        metrics.totalPercent !== null &&
        metrics.totalStatus
          ? formatPerformanceBadge(
              metrics.totalPercent,
              metrics.totalStatus,
              metrics.totalGoalReached,
            )
          : 'Intet mål for valgte filtre'
      }
      isPresentation={isPresentation}
    />
  ) : null;

  const allKpiCards = [...serviceKpiCards, ...(samletCard ? [samletCard] : [])];
  const kpiGridCols =
    allKpiCards.length === 1
      ? 'grid-cols-1'
      : allKpiCards.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : allKpiCards.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  const activeSamletTarget =
    filters.afdeling !== 'alle' && filters.ydelse === 'alle'
      ? monthTargets.monthlyByDepartment[filters.afdeling]
      : filters.ydelse !== 'alle' && filters.afdeling === 'alle'
        ? monthTargets.monthlyByService[filters.ydelse]
        : filters.afdeling === 'alle' && filters.ydelse === 'alle'
          ? metrics.totalTarget
          : null;

  const monthTitle = capitalizeFirst(metrics.monthLabel);

  const barsHeading =
    metrics.hasApplicableTargetForSamlet &&
    activeSamletTarget !== null &&
    metrics.totalPercent !== null
      ? `Booket mod mål, fordelt på afdeling · Samlet ${metrics.totalBooked} af ${activeSamletTarget} · ${metrics.totalPercent} %`
      : `Booket fordelt på afdeling · Samlet ${metrics.totalBooked}`;

  const extraMonthlyCardsOpen =
    visibility.maanedBookingkapacitet || visibility.maanedAfvisningsaarsager;

  return (
    <div
      className={`flex flex-col ${
        isPresentation ? 'gap-2.5 2xl:gap-5' : 'gap-3'
      }`}
    >
      {allKpiCards.length > 0 && (
        <div
          className={`grid ${
            isPresentation ? 'gap-2.5 2xl:gap-4' : 'gap-3'
          } ${kpiGridCols}`}
        >
          {allKpiCards}
        </div>
      )}

      {visibility.maanedAfdelingerModMaal && (
        <section
          className={`rounded-lg border border-[#E2E6F0] bg-white ${
            isPresentation ? 'px-5 py-3.5 2xl:px-6 2xl:py-6' : 'px-5 py-4'
          }`}
        >
          <h2
            className={`mb-3 font-bold text-[#16165A] ${
              isPresentation
                ? 'text-[13.5px] 2xl:mb-5 2xl:text-[16px]'
                : 'text-[13px]'
            }`}
          >
            {barsHeading}
          </h2>

          <div
            className={`flex flex-col ${
              isPresentation
                ? extraMonthlyCardsOpen
                  ? 'gap-3 2xl:gap-5'
                  : 'gap-4 2xl:gap-7'
                : 'gap-4'
            }`}
          >
            {metrics.stackedBars.map((bar) => {
              const target = bar.target ?? 0;
              const hasTarget = bar.target !== null && bar.target > 0;
              const scaleMax = hasTarget
                ? Math.max(target, bar.booked)
                : Math.max(1, bar.booked);

              const targetLineLeftPct = hasTarget
                ? (target / scaleMax) * 100
                : 0;
              const remainingToTarget = hasTarget
                ? Math.max(0, target - bar.booked)
                : 0;
              const remainingPct = hasTarget
                ? (remainingToTarget / scaleMax) * 100
                : 0;

              return (
                <div key={bar.id}>
                  <h3
                    className={`mb-1.5 font-bold text-[#16165A] ${
                      isPresentation
                        ? 'text-[16px] 2xl:text-[21px]'
                        : 'text-[15.5px]'
                    }`}
                  >
                    {bar.label}
                  </h3>
                  <div className="flex items-center gap-4">
                    <div
                      className={`relative flex flex-1 items-stretch ${
                        isPresentation
                          ? extraMonthlyCardsOpen
                            ? 'h-[38px] 2xl:h-[54px]'
                            : 'h-[48px] 2xl:h-[70px]'
                          : 'h-[42px]'
                      }`}
                    >
                      <div className="flex h-full w-full items-stretch">
                        {bar.segments.map((seg) => {
                          const widthPct = (seg.count / scaleMax) * 100;
                          return (
                            <div
                              key={seg.deptId}
                              title={`${seg.deptName}: ${seg.count}`}
                              className="flex items-center justify-center overflow-hidden font-bold text-white tabular-nums transition-all"
                              style={{
                                width: `${widthPct}%`,
                                backgroundColor: seg.color,
                              }}
                            >
                              {widthPct >= 3.2 && (
                                <span
                                  className={
                                    isPresentation
                                      ? 'text-[14.5px] 2xl:text-[19px]'
                                      : 'text-[13px]'
                                  }
                                >
                                  {seg.count}
                                </span>
                              )}
                            </div>
                          );
                        })}

                        {hasTarget && remainingToTarget > 0 && (
                          <div
                            aria-hidden="true"
                            className="border border-l-0 border-dashed border-[#B7C0D6] bg-[#F2F4FA]"
                            style={{ width: `${remainingPct}%` }}
                          />
                        )}
                      </div>

                      {hasTarget && (
                        <div
                          aria-label={`Mål ${target}`}
                          className="pointer-events-none absolute -top-1.5 -bottom-1.5 w-[3px] -translate-x-1/2 bg-[#16165A]"
                          style={{ left: `${targetLineLeftPct}%` }}
                        />
                      )}
                    </div>

                    <div
                      className={`shrink-0 leading-tight ${
                        isPresentation
                          ? 'w-[165px] 2xl:w-[215px]'
                          : 'w-[152px]'
                      }`}
                    >
                      <div
                        className={`font-bold text-[#16165A] tabular-nums ${
                          isPresentation
                            ? 'text-[15px] 2xl:text-[20px]'
                            : 'text-[14px]'
                        }`}
                      >
                        {hasTarget ? `mål ${target}` : 'intet mål'}
                      </div>
                      <div
                        className={`mt-0.5 font-bold tabular-nums ${
                          isPresentation
                            ? 'text-[13px] 2xl:text-[16.5px]'
                            : 'text-[12px]'
                        } ${statusTextColor(bar.status, useStatusColors)}`}
                      >
                        {hasTarget && bar.percent !== null
                          ? `${bar.booked} booket · ${bar.percent} %`
                          : `${bar.booked} booket`}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {visibility.maanedAfdelingsforklaring && (
            <div
              className={`mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF1F7] pt-3 ${
                isPresentation
                  ? 'text-[12.5px] 2xl:mt-6 2xl:pt-4 2xl:text-[15px]'
                  : 'text-[12px]'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                {metrics.activeDepartmentsLegend.map((dept) => (
                  <span
                    key={dept.id}
                    className="inline-flex items-center gap-2 font-medium text-[#1E2440]"
                  >
                    <span
                      className="inline-block h-3.5 w-3.5 rounded-[2px]"
                      style={{ backgroundColor: dept.color }}
                    />
                    {dept.name}
                  </span>
                ))}
              </div>
              <span className="text-[#7A8299]">
                Stiplet område = resterende til målet
              </span>
            </div>
          )}
        </section>
      )}

      {visibility.maanedMedarbejdere && (
        <section
          className={`rounded-lg border border-[#E2E6F0] bg-white ${
            isPresentation ? 'px-5 py-2.5 2xl:px-6 2xl:py-4' : 'px-5 py-3'
          }`}
        >
          <div className="mb-2 flex items-center gap-1.5">
            <h2
              className={`font-bold text-[#16165A] ${
                isPresentation ? 'text-[13.5px]' : 'text-[12.5px]'
              }`}
            >
              Bookinger pr. medarbejder · {monthTitle}
            </h2>
            <TooltipInfo
              label="Forklaring på medarbejderoversigt"
              text="Fiktive eksempelantal pr. medarbejder for den valgte måned."
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {metrics.medarbejdere.map((s) => (
              <div
                key={s.seller}
                className="flex items-center justify-between rounded-md border border-[#E8ECF5] bg-[#F6F8FC] px-3 py-1.5"
              >
                <span
                  className={`font-medium text-[#1E2440] ${
                    isPresentation ? 'text-[14px]' : 'text-[12px]'
                  }`}
                >
                  {s.seller}
                </span>
                <span
                  className={`font-bold text-[#16165A] tabular-nums ${
                    isPresentation ? 'text-[15px]' : 'text-[13px]'
                  }`}
                >
                  {s.booked}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {extraMonthlyCardsOpen && (
        <div
          className={`grid gap-3 ${
            visibility.maanedBookingkapacitet &&
            visibility.maanedAfvisningsaarsager
              ? 'grid-cols-1 lg:grid-cols-2'
              : 'grid-cols-1'
          }`}
        >
          {visibility.maanedBookingkapacitet && (
            <section className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
              <h2 className="mb-1.5 text-[12.5px] font-bold text-[#16165A]">
                Bookingkapacitet · {monthTitle}
              </h2>
              {metrics.capacity.capacityLimitedByFilters ? (
                <p className="text-[11.5px] text-[#5E6780]">
                  Ikke opdelt på valgte filtre (kapacitet kan kun opgøres samlet
                  eller pr. afdeling).
                </p>
              ) : (
                <>
                  <p className="mb-2 text-[11.5px] text-[#5E6780] tabular-nums">
                    Tider i alt:{' '}
                    <strong className="text-[#16165A]">
                      {metrics.capacity.totalTiderIAlt}
                    </strong>{' '}
                    · Booket:{' '}
                    <strong className="text-[#16165A]">
                      {metrics.capacity.totalBooket}
                    </strong>{' '}
                    · Resterende:{' '}
                    <strong className="text-[#16165A]">
                      {metrics.capacity.totalResterende}
                    </strong>{' '}
                    · Belægning:{' '}
                    <strong className="text-[#16165A]">
                      {metrics.capacity.totalBelaegningPercent} %
                    </strong>
                  </p>
                  <table className="w-full border-collapse text-[11.5px]">
                    <thead>
                      <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                        <th className="py-1 font-medium">Afdeling</th>
                        <th className="py-1 text-center font-medium">
                          Tider i alt
                        </th>
                        <th className="py-1 text-center font-medium">Booket</th>
                        <th className="py-1 text-center font-medium">
                          Resterende
                        </th>
                        <th className="py-1 text-right font-medium">
                          Belægning
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1F7]">
                      {metrics.capacity.rows.map((r) => (
                        <tr key={r.id}>
                          <td className="py-1 font-medium text-[#1E2440]">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: r.color }}
                              />
                              {r.name}
                            </span>
                          </td>
                          <td className="py-1 text-center tabular-nums">
                            {r.tiderIAlt ?? 'Ingen data'}
                          </td>
                          <td className="py-1 text-center font-semibold text-[#16165A] tabular-nums">
                            {r.booket ?? '—'}
                          </td>
                          <td className="py-1 text-center tabular-nums">
                            {r.resterende ?? '—'}
                          </td>
                          <td className="py-1 text-right tabular-nums">
                            {r.belaegningPercent !== null
                              ? `${r.belaegningPercent} %`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </section>
          )}

          {visibility.maanedAfvisningsaarsager && (
            <section className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
              <h2 className="mb-2 text-[12.5px] font-bold text-[#16165A]">
                Afvisningsårsager · Forundersøgelse · {monthTitle}
              </h2>
              <table className="w-full border-collapse text-[11.5px]">
                <thead>
                  <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                    <th className="py-1 font-medium">Årsag</th>
                    <th className="py-1 text-right font-medium">Antal</th>
                    <th className="py-1 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F7]">
                  {metrics.monthlyRejections.rows.map((row) => (
                    <tr key={row.reason}>
                      <td className="py-1 font-medium text-[#1E2440]">
                        {row.reason}
                      </td>
                      <td className="py-1 text-right font-semibold text-[#16165A] tabular-nums">
                        {row.count}
                      </td>
                      <td className="py-1 text-right text-[#5E6780] tabular-nums">
                        {row.percent} %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {metrics.monthlyRejections.unclassifiedCount > 0 && (
                <p className="mt-1.5 text-[10.5px] text-[#7A8299]">
                  {metrics.monthlyRejections.total} afviste leads i alt (heraf{' '}
                  {metrics.monthlyRejections.unclassifiedCount} uklassificerede
                  demoposter).
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

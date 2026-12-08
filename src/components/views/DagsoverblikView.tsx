import { useState } from 'react';
import { DEPARTMENT_MAP, SERVICES } from '../../data/referenceConfig';
import type {
  FilterState,
  ServiceId,
  TargetConfig,
  VisibilityConfig,
} from '../../types/dashboard';
import {
  computeDailyMetrics,
  formatPerformanceBadge,
} from '../../utils/calculations';
import { KpiCard, statusToAccentTone } from '../KpiCard';
import { TooltipInfo } from '../TooltipInfo';

interface DagsoverblikViewProps {
  filters: FilterState;
  targets: TargetConfig;
  visibility: VisibilityConfig;
  isPresentation?: boolean;
}

const SHORT_STATUS_LABELS: Record<string, string> = {
  'Afventer første kontakt': 'Afventer 1. kontakt',
  'Kontakt endnu ikke opnået': 'Ikke opnået endnu',
  'Kontaktet – afventer afklaring': 'Afventer afklaring',
  Booket: 'Booket',
  Afvist: 'Afvist',
};

export function DagsoverblikView({
  filters,
  targets,
  visibility,
  isPresentation = false,
}: DagsoverblikViewProps) {
  const [chartYdelse, setChartYdelse] = useState<ServiceId | 'alle'>('alle');

  const effectiveChartYdelse =
    filters.ydelse !== 'alle' ? filters.ydelse : chartYdelse;

  const metrics = computeDailyMetrics(
    filters,
    targets,
    effectiveChartYdelse,
  );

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
          Der er endnu ikke indlæst dagstal eller kapacitet for {dept.name} i
          demoversionen. Vælg en anden afdeling eller nulstil filtrene.
        </p>
      </div>
    );
  }

  const dayContext = metrics.isSelectedToday ? 'I dag' : metrics.dateLabel;

  const visibleKpis = [
    visibility.dagsNyeLeads && (
      <KpiCard
        key="nye-leads"
        title={metrics.isSelectedToday ? 'Nye leads i dag' : `Nye leads · ${metrics.dateLabel}`}
        primaryValue={metrics.nyeLeads.total}
        accentTone="yellow"
        isPresentation={isPresentation}
        subText={`${metrics.nyeLeads.selvhenvendelser} selvhenvendelser · ${metrics.nyeLeads.manuelt} manuelt oprettet · ${metrics.nyeLeads.onlineBooking} fra online booking`}
      />
    ),
    visibility.dagsKontaktet && (
      <KpiCard
        key="kontaktet"
        title="Kontaktede nye leads"
        primaryValue={metrics.kontaktet.count}
        secondaryValue={`af ${metrics.kontaktet.totalLeads}`}
        extraLine={`${metrics.kontaktet.contactRatePercent} % kontaktet`}
        accentTone={
          metrics.kontaktet.status
            ? statusToAccentTone(metrics.kontaktet.status)
            : 'yellow'
        }
        status={metrics.kontaktet.status}
        isPresentation={isPresentation}
        badgeText={
          metrics.kontaktet.target !== null && metrics.kontaktet.status
            ? formatPerformanceBadge(
                metrics.kontaktet.performancePercent,
                metrics.kontaktet.status,
                metrics.kontaktet.goalReached,
                `af mål (${metrics.kontaktet.target})`,
              )
            : 'Mål gælder samlet dag'
        }
      />
    ),
    visibility.dagsOpkaldsforsog && (
      <KpiCard
        key="opkaldsforsog"
        title="Opkaldsforsøg"
        primaryValue={metrics.opkaldsforsog.calls}
        secondaryValue="opkald"
        accentTone="yellow"
        isPresentation={isPresentation}
        subText="Opkald til leads uden booking (forsøg, ikke unikke leads)"
      />
    ),
    visibility.dagsBookedeForundersogelser && (
      <KpiCard
        key="bookede-fu"
        title="Bookede forundersøgelser"
        primaryValue={metrics.bookedeForundersogelser.count}
        secondaryValue={
          metrics.bookedeForundersogelser.target !== null
            ? `/ ${metrics.bookedeForundersogelser.target}`
            : 'booket'
        }
        extraLine={
          metrics.bookedeForundersogelser.fromOlderLeads > 0
            ? `Heraf ${metrics.bookedeForundersogelser.fromOlderLeads} fra tidligere lead`
            : undefined
        }
        emphasized
        accentTone={
          metrics.bookedeForundersogelser.status
            ? statusToAccentTone(metrics.bookedeForundersogelser.status)
            : 'neutral'
        }
        status={metrics.bookedeForundersogelser.status}
        isPresentation={isPresentation}
        badgeText={
          metrics.bookedeForundersogelser.performancePercent !== null &&
          metrics.bookedeForundersogelser.status
            ? formatPerformanceBadge(
                metrics.bookedeForundersogelser.performancePercent,
                metrics.bookedeForundersogelser.status,
                metrics.bookedeForundersogelser.goalReached,
                'af dagsmålet',
              )
            : 'Mål gælder samlet dag'
        }
      />
    ),
  ].filter(Boolean);

  const kpiGridCols =
    visibleKpis.length === 1
      ? 'grid-cols-1'
      : visibleKpis.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : visibleKpis.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  const showLeftColumn =
    visibility.dagsOpkaldVsBooket || visibility.dagsAfvisningsaarsager;
  const showRightColumn =
    visibility.dagsRingerunde ||
    visibility.dagsLeadStatus ||
    visibility.dagsMedarbejdere ||
    visibility.dagsAfdelingstabel;

  const maxBarValue = Math.max(
    1,
    ...metrics.fiveDaySeries.flatMap((d) => [
      d.opkaldsforsog ?? 0,
      d.booketInd ?? 0,
    ]),
  );

  const maxRejValue = Math.max(
    1,
    ...metrics.afvisninger.rows.map((r) => r.count),
  );

  const rejectionBarColors = [
    '#3F46B5',
    '#4E55C1',
    '#6369CC',
    '#7F85D8',
    '#9B9FE2',
  ];

  return (
    <div
      className={`flex flex-col ${
        isPresentation ? 'gap-2 2xl:gap-4' : 'gap-2.5'
      }`}
    >
      {visibleKpis.length > 0 && (
        <div
          className={`grid ${
            isPresentation ? 'gap-2 2xl:gap-4' : 'gap-2.5'
          } ${kpiGridCols}`}
        >
          {visibleKpis}
        </div>
      )}

      {(showLeftColumn || showRightColumn) && (
        <div
          className={`grid ${
            isPresentation ? 'gap-2 2xl:gap-4' : 'gap-2.5'
          } ${
            showLeftColumn && showRightColumn
              ? 'grid-cols-1 lg:grid-cols-12'
              : 'grid-cols-1'
          }`}
        >
          {showLeftColumn && (
            <div
              className={`flex flex-col ${
                isPresentation ? 'gap-2 2xl:gap-4' : 'gap-2.5'
              } ${showRightColumn ? 'lg:col-span-6' : ''}`}
            >
              {visibility.dagsOpkaldVsBooket && (
                <section
                  className={`rounded-lg border border-[#E2E6F0] bg-white ${
                    isPresentation ? 'px-3.5 py-2 2xl:px-5 2xl:py-4' : 'px-4 py-2.5'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h2
                      className={`font-bold text-[#16165A] ${
                        isPresentation
                          ? 'text-[12px] 2xl:text-[15px]'
                          : 'text-[12.5px]'
                      }`}
                    >
                      Opkaldsforsøg vs. bookede forundersøgelser · De sidste 5 dage
                    </h2>
                  </div>

                  {!isPresentation && (
                    <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#5E6780]">
                      <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-0.5 text-[#16165A]">
                        <span className="font-semibold">Ydelse:</span>
                        <select
                          aria-label="Diagramfilter for ydelse"
                          value={effectiveChartYdelse}
                          disabled={filters.ydelse !== 'alle'}
                          onChange={(e) =>
                            setChartYdelse(e.target.value as ServiceId | 'alle')
                          }
                          className="cursor-pointer bg-transparent font-medium text-[#16165A] focus:outline-none disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          <option value="alle">Alle</option>
                          {SERVICES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}

                  <div
                    className={`flex items-end justify-center gap-4 border-b border-[#D8DCE8] px-2 pt-2 pb-0 sm:gap-6 ${
                      isPresentation
                        ? 'h-[104px] 2xl:h-[210px]'
                        : 'h-[135px]'
                    }`}
                  >
                    {metrics.fiveDaySeries.map((day) => {
                      if (!day.hasData) {
                        return (
                          <div
                            key={day.date}
                            title="Ingen registrerede data for denne dag i demoversionen"
                            className={`flex h-full flex-col items-center justify-center ${
                              isPresentation
                                ? 'w-[64px] 2xl:w-[82px]'
                                : 'w-[64px]'
                            }`}
                          >
                            <span className="rounded bg-[#F4F6FB] px-1.5 py-0.5 text-[9.5px] font-medium text-[#7A8299]">
                              Ingen data
                            </span>
                          </div>
                        );
                      }
                      const callsVal = day.opkaldsforsog ?? 0;
                      const bookedVal = day.booketInd ?? 0;
                      const ringetPct = callsVal / maxBarValue;
                      const booketPct = bookedVal / maxBarValue;
                      return (
                        <div
                          key={day.date}
                          className={`flex h-full flex-col items-center justify-end ${
                            isPresentation
                              ? 'w-[64px] 2xl:w-[82px]'
                              : 'w-[64px]'
                          }`}
                        >
                          <div className="flex h-full items-end gap-1">
                            <div className="flex h-full flex-col items-center justify-end">
                              <span
                                className={`mb-0.5 font-semibold text-[#16165A] tabular-nums ${
                                  isPresentation
                                    ? 'text-[10.5px] 2xl:text-[13px]'
                                    : 'text-[10px]'
                                }`}
                              >
                                {callsVal}
                              </span>
                              <div
                                className={`rounded-t-[2px] bg-[#16165A] transition-all ${
                                  isPresentation ? 'w-4 2xl:w-6' : 'w-4'
                                }`}
                                style={{
                                  height: `${Math.max(
                                    callsVal > 0 ? 4 : 0,
                                    Math.round(ringetPct * 78),
                                  )}%`,
                                }}
                              />
                            </div>
                            <div className="flex h-full flex-col items-center justify-end">
                              <span
                                className={`mb-0.5 font-semibold text-[#16165A] tabular-nums ${
                                  isPresentation
                                    ? 'text-[10.5px] 2xl:text-[13px]'
                                    : 'text-[10px]'
                                }`}
                              >
                                {bookedVal}
                              </span>
                              <div
                                className={`rounded-t-[2px] bg-[#E5A910] transition-all ${
                                  isPresentation ? 'w-4 2xl:w-6' : 'w-4'
                                }`}
                                style={{
                                  height: `${Math.max(
                                    bookedVal > 0 ? 4 : 0,
                                    Math.round(booketPct * 78),
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-1 flex justify-center gap-4 px-2 sm:gap-6">
                    {metrics.fiveDaySeries.map((day) => (
                      <div
                        key={day.date}
                        className={`whitespace-nowrap text-center ${
                          day.isSelected
                            ? 'font-bold text-[#16165A]'
                            : 'text-[#5E6780]'
                        } ${
                          isPresentation
                            ? 'w-[64px] text-[10.5px] 2xl:w-[82px] 2xl:text-[13px]'
                            : 'w-[64px] text-[10.5px]'
                        }`}
                      >
                        {day.dayLabel}
                      </div>
                    ))}
                  </div>

                  <div
                    className={`mt-1.5 flex items-center gap-3 text-[#5E6780] ${
                      isPresentation
                        ? 'text-[11px] 2xl:text-[13px]'
                        : 'text-[11px]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#16165A]" />
                      Opkaldsforsøg
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#E5A910]" />
                      Bookede forundersøgelser
                    </span>
                  </div>
                </section>
              )}

              {visibility.dagsAfvisningsaarsager && (
                <section
                  className={`rounded-lg border border-[#E2E6F0] bg-white ${
                    isPresentation ? 'px-3.5 py-2 2xl:px-5 2xl:py-4' : 'px-4 py-2.5'
                  }`}
                >
                  <h2
                    className={`mb-1.5 font-bold text-[#16165A] ${
                      isPresentation
                        ? 'text-[12px] 2xl:text-[15px]'
                        : 'text-[12.5px]'
                    }`}
                  >
                    Afvisningsårsager · Forundersøgelse · {dayContext}
                  </h2>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                        <th className="py-1 pr-2 font-medium">Årsag</th>
                        <th className="w-[38%] py-1 pr-2 font-medium">
                          Fordeling
                        </th>
                        <th className="w-12 py-1 text-right font-medium">
                          Antal
                        </th>
                        <th className="w-12 py-1 text-right font-medium">
                          %
                        </th>
                      </tr>
                    </thead>
                    <tbody
                      className={`divide-y divide-[#EEF1F7] ${
                        isPresentation
                          ? 'text-[11px] 2xl:text-[14px]'
                          : 'text-[11.5px]'
                      }`}
                    >
                      {metrics.afvisninger.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-3 text-center text-[#647087]"
                          >
                            Ingen afvisninger for de valgte filtre.
                          </td>
                        </tr>
                      ) : (
                        metrics.afvisninger.rows.map((row, idx) => {
                          const widthPct = Math.round(
                            (row.count / maxRejValue) * 100,
                          );
                          return (
                            <tr key={row.reason}>
                              <td
                                className={`pr-2 font-medium text-[#1E2440] ${
                                  isPresentation ? 'py-1 2xl:py-2' : 'py-1'
                                }`}
                              >
                                {row.reason}
                              </td>
                              <td
                                className={`pr-2 ${
                                  isPresentation ? 'py-1 2xl:py-2' : 'py-1'
                                }`}
                              >
                                <div className="h-[7px] w-full rounded-full bg-[#F1F3F9]">
                                  <div
                                    className="h-[7px] rounded-full transition-all"
                                    style={{
                                      width: `${widthPct}%`,
                                      backgroundColor:
                                        rejectionBarColors[
                                          idx % rejectionBarColors.length
                                        ],
                                    }}
                                  />
                                </div>
                              </td>
                              <td
                                className={`text-right font-semibold text-[#16165A] tabular-nums ${
                                  isPresentation ? 'py-1 2xl:py-2' : 'py-1'
                                }`}
                              >
                                {row.count}
                              </td>
                              <td
                                className={`text-right text-[#5E6780] tabular-nums ${
                                  isPresentation ? 'py-1 2xl:py-2' : 'py-1'
                                }`}
                              >
                                {row.percent} %
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  <p className="mt-1.5 text-[10.5px] text-[#7A8299]">
                    Rangeret efter antal. {metrics.afvisninger.total} afviste
                    leads ({metrics.dateLabel}). Procenter er afrundet.
                  </p>
                </section>
              )}
            </div>
          )}

          {showRightColumn && (
            <div
              className={`flex flex-col ${
                isPresentation ? 'gap-2 2xl:gap-4' : 'gap-2.5'
              } ${showLeftColumn ? 'lg:col-span-6' : ''}`}
            >
              {(visibility.dagsRingerunde ||
                visibility.dagsLeadStatus ||
                visibility.dagsMedarbejdere) && (
                <section
                  className={`rounded-lg border border-[#E2E6F0] bg-white ${
                    isPresentation ? 'px-3.5 py-2 2xl:px-5 2xl:py-4' : 'px-4 py-2.5'
                  }`}
                >
                  {visibility.dagsLeadStatus && (
                    <div
                      className={
                        visibility.dagsRingerunde || visibility.dagsMedarbejdere
                          ? 'mb-2 border-b border-[#EEF1F7] pb-2'
                          : ''
                      }
                    >
                      <div className="mb-1 flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <h2
                            className={`font-bold text-[#16165A] ${
                              isPresentation
                                ? 'text-[12px] 2xl:text-[14.5px]'
                                : 'text-[12px]'
                            }`}
                          >
                            Status på nye leads · {dayContext}
                          </h2>
                          <TooltipInfo
                            label="Forklaring på leadstatus"
                            text="Gensidigt udelukkende statusfordeling for de leads der er oprettet den valgte dag (summen svarer til Nye leads). Adskilt fra den samlede opfølgningskø."
                          />
                        </div>
                        <span className="text-[10.5px] font-medium text-[#5E6780] tabular-nums">
                          {metrics.ringerunde.newLeadsNeedingAttention} af{' '}
                          {metrics.nyeLeads.total} afventer kontakt
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {metrics.leadStatusBreakdown.map((item) => (
                          <div
                            key={item.status}
                            className="rounded border border-[#E8ECF5] bg-[#FAFBFD] px-1.5 py-1 text-center"
                          >
                            <div
                              className={`font-bold text-[#16165A] tabular-nums ${
                                isPresentation ? 'text-[13px] 2xl:text-[16px]' : 'text-[13.5px]'
                              }`}
                            >
                              {item.count}
                            </div>
                            <div className="truncate text-[9.5px] leading-tight text-[#5E6780]" title={item.status}>
                              {SHORT_STATUS_LABELS[item.status] ?? item.status}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {visibility.dagsRingerunde && (
                    <div className={visibility.dagsMedarbejdere ? 'mb-1.5 2xl:mb-3' : ''}>
                      <div className="mb-1 flex items-center gap-1.5">
                        <h2
                          className={`font-bold text-[#16165A] ${
                            isPresentation
                              ? 'text-[12px] 2xl:text-[15px]'
                              : 'text-[12.5px]'
                          }`}
                        >
                          Ringerunde – leads uden booking
                        </h2>
                        <TooltipInfo
                          label="Forklaring på ringerunde"
                          text="Samlet åben opfølgningskø på tværs af oprettelsesdatoer for ikke-bookede og ikke-afviste leads med mindst 1 opkaldsforsøg. 5. gang omfatter 5 eller flere forsøg."
                        />
                      </div>

                      <div className="grid grid-cols-5 gap-2">
                        {metrics.ringerunde.buckets.map((b) => (
                          <div
                            key={b.bucket}
                            className={`rounded-md border border-[#E8ECF5] bg-[#F4F6FB] px-2 text-center ${
                              isPresentation ? 'py-1 2xl:py-2.5' : 'py-1.5'
                            }`}
                          >
                            <div
                              className={`font-extrabold leading-tight text-[#16165A] tabular-nums ${
                                isPresentation
                                  ? 'text-[17px] 2xl:text-[24px]'
                                  : 'text-[17px]'
                              }`}
                            >
                              {b.count}
                            </div>
                            <div
                              className={`mt-0.5 text-[#5E6780] ${
                                isPresentation
                                  ? 'text-[10px] 2xl:text-[12.5px]'
                                  : 'text-[10.5px]'
                              }`}
                            >
                              {b.label}
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="mt-1 text-[10.5px] text-[#7A8299]">
                        I alt {metrics.ringerunde.total} leads i åben
                        opfølgningskø på tværs af datoer (5+ forsøg vises som 5.
                        gang).
                      </p>
                    </div>
                  )}

                  {visibility.dagsMedarbejdere && (
                    <div>
                      <div className="mb-1 flex items-center gap-1.5">
                        <h2
                          className={`font-bold text-[#16165A] ${
                            isPresentation
                              ? 'text-[12px] 2xl:text-[15px]'
                              : 'text-[12.5px]'
                          }`}
                        >
                          Medarbejderaktivitet · {dayContext}
                        </h2>
                        <TooltipInfo
                          label="Forklaring på medarbejderaktivitet"
                          text="Tæller kontakter og bookinger foretaget den valgte dag på tværs af både nye og tidligere oprettede leads."
                        />
                      </div>
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                            <th className="py-0.5 font-medium">Medarbejder</th>
                            <th className="py-0.5 text-center font-medium">
                              Kontaktet
                            </th>
                            <th className="py-0.5 text-center font-medium">
                              Booket
                            </th>
                          </tr>
                        </thead>
                        <tbody
                          className={`divide-y divide-[#EEF1F7] ${
                            isPresentation
                              ? 'text-[11px] 2xl:text-[14px]'
                              : 'text-[11.5px]'
                          }`}
                        >
                          {metrics.medarbejdere.map((row) => (
                            <tr key={row.seller}>
                              <td
                                className={`font-medium text-[#1E2440] ${
                                  isPresentation ? 'py-[1.5px] 2xl:py-1.5' : 'py-0.5'
                                }`}
                              >
                                {row.seller}
                              </td>
                              <td
                                className={`text-center font-semibold text-[#16165A] tabular-nums ${
                                  isPresentation ? 'py-[1.5px] 2xl:py-1.5' : 'py-0.5'
                                }`}
                              >
                                {row.kontaktet}
                              </td>
                              <td
                                className={`text-center font-semibold text-[#16165A] tabular-nums ${
                                  isPresentation ? 'py-[1.5px] 2xl:py-1.5' : 'py-0.5'
                                }`}
                              >
                                {row.booket}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {visibility.dagsAfdelingstabel && (
                <section
                  className={`rounded-lg border border-[#E2E6F0] bg-white ${
                    isPresentation ? 'px-3.5 py-2 2xl:px-5 2xl:py-4' : 'px-4 py-2.5'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5">
                    <h2
                      className={`font-bold text-[#16165A] ${
                        isPresentation
                          ? 'text-[12px] 2xl:text-[15px]'
                          : 'text-[12.5px]'
                      }`}
                    >
                      Forundersøgelser pr. afdeling · {dayContext}
                    </h2>
                    <TooltipInfo
                      label="Forklaring på ledige tider"
                      text="Ledige tider viser oprindeligt udbudt kapacitet pr. afdeling. Når der filtreres på ydelse, kanal eller medarbejder, udelades belægningsprocenten for at undgå skæv nævner."
                    />
                  </div>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                        <th className="py-0.5 font-medium">Afdeling</th>
                        <th className="py-0.5 text-center font-medium">
                          Ledige tider
                        </th>
                        <th className="py-0.5 text-center font-medium">Booket</th>
                        <th className="py-0.5 text-center font-medium">
                          % booket
                        </th>
                        <th className="py-0.5 text-right font-medium">Afvist</th>
                      </tr>
                    </thead>
                    <tbody
                      className={`divide-y divide-[#EEF1F7] ${
                        isPresentation
                          ? 'text-[11px] 2xl:text-[14px]'
                          : 'text-[11.5px]'
                      }`}
                    >
                      {metrics.afdelinger.rows.map((row) => (
                        <tr key={row.id}>
                          <td
                            className={`font-medium text-[#1E2440] ${
                              isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: row.color }}
                              />
                              {row.name}
                            </span>
                          </td>
                          <td
                            className={`text-center text-[#1E2440] tabular-nums ${
                              isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                            }`}
                          >
                            {!row.hasData
                              ? 'Ingen data'
                              : row.ledigeTider !== null
                                ? row.ledigeTider
                                : '—'}
                          </td>
                          <td
                            className={`text-center font-semibold text-[#1E8E4E] tabular-nums ${
                              isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                            }`}
                          >
                            {row.booket ?? '—'}
                          </td>
                          <td
                            className={`text-center text-[#1E2440] tabular-nums ${
                              isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                            }`}
                          >
                            {row.percentBooket !== null
                              ? `${row.percentBooket} %`
                              : '—'}
                          </td>
                          <td
                            className={`text-right text-[#1E2440] tabular-nums ${
                              isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                            }`}
                          >
                            {row.afvist ?? '—'}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t border-[#CBD3E6] font-bold text-[#16165A]">
                        <td
                          className={
                            isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                          }
                        >
                          I alt
                        </td>
                        <td
                          className={`text-center tabular-nums ${
                            isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                          }`}
                        >
                          {metrics.afdelinger.totalLedige ?? '—'}
                        </td>
                        <td
                          className={`text-center text-[#1E8E4E] tabular-nums ${
                            isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                          }`}
                        >
                          {metrics.afdelinger.totalBooket}
                        </td>
                        <td
                          className={`text-center tabular-nums ${
                            isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                          }`}
                        >
                          {metrics.afdelinger.totalPercentBooket !== null
                            ? `${metrics.afdelinger.totalPercentBooket} %`
                            : '—'}
                        </td>
                        <td
                          className={`text-right tabular-nums ${
                            isPresentation ? 'py-[2px] 2xl:py-1.5' : 'py-1'
                          }`}
                        >
                          {metrics.afdelinger.totalAfvist}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p className="mt-1 text-[10.5px] text-[#7A8299]">
                    {metrics.afdelinger.capacityLimitedByFilters
                      ? 'Kapacitet og % booket opdeles ikke på ydelse, kanal eller medarbejder. Booket og afvist er filtreret.'
                      : `Demokapacitet pr. afdeling. Booket og afvist gælder forundersøgelser for ${metrics.dateLabel.toLowerCase()}.`}
                  </p>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

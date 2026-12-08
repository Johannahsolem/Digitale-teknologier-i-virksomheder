import { useState } from 'react';
import { DEPARTMENT_MAP, DEPARTMENTS } from '../../data/referenceConfig';
import type {
  DepartmentId,
  FilterState,
  HeatmapPeriodType,
  TargetConfig,
} from '../../types/dashboard';
import {
  computeHeatmapData,
  computeMonthlyMetrics,
  computeTelephonySnapshot,
} from '../../utils/calculations';
import { TooltipInfo } from '../TooltipInfo';

interface SupplerendeCardProps {
  filters: FilterState;
  targets: TargetConfig;
  isPresentation?: boolean;
}

function capitalizeFirst(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function getHeatmapCellStyle(val: number, maxVal: number) {
  if (maxVal <= 0 || val === 0) {
    return { backgroundColor: '#F1F3F9', color: '#647087' };
  }
  if (val === maxVal) {
    return { backgroundColor: '#E5A910', color: '#16165A', fontWeight: 700 };
  }
  const ratio = val / maxVal;
  if (ratio >= 0.72) {
    return { backgroundColor: '#252A7B', color: '#FFFFFF', fontWeight: 600 };
  }
  if (ratio >= 0.5) {
    return { backgroundColor: '#5B64C7', color: '#FFFFFF', fontWeight: 600 };
  }
  if (ratio >= 0.3) {
    return { backgroundColor: '#9CA4E3', color: '#16165A', fontWeight: 500 };
  }
  return { backgroundColor: '#E3E6F6', color: '#16165A', fontWeight: 500 };
}

export function SupplerendeTidspunktCard({
  filters,
  isPresentation = false,
}: Pick<SupplerendeCardProps, 'filters' | 'isPresentation'>) {
  const [periodType, setPeriodType] = useState<HeatmapPeriodType>('uge');
  const [subPeriod, setSubPeriod] = useState<string>('uge-45');
  const [customStart, setCustomStart] = useState<string>('2026-11-02');
  const [customEnd, setCustomEnd] = useState<string>('2026-11-06');

  const effectiveSub =
    periodType === 'dag'
      ? filters.dato
      : periodType === 'maaned'
        ? filters.maaned
        : subPeriod;

  const {
    matrix,
    maxValue,
    totalContacts,
    bestDayName,
    bestSlot,
    noDataDepartment,
  } = computeHeatmapData(periodType, effectiveSub, filters, {
    start: customStart,
    end: customEnd,
  });

  const periodOptions: { id: HeatmapPeriodType; label: string }[] = [
    { id: 'dag', label: 'dag' },
    { id: 'uge', label: 'uge' },
    { id: 'maaned', label: 'måned' },
    { id: 'valgfri', label: 'valgfri dato' },
  ];

  return (
    <section className="flex flex-col justify-between rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <h2
            className={`font-bold text-[#16165A] ${
              isPresentation ? 'text-[14px]' : 'text-[12px]'
            }`}
          >
            Flest opnåede kontakter · Forundersøgelse
          </h2>
          <TooltipInfo
            label="Forklaring på kontakttidspunkter"
            text="Beregnes direkte ud fra daterede kontakthændelser i det valgte tidsrum og under de aktive filtre."
          />
        </div>

        {!isPresentation && (
          <div className="mb-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] text-[#5E6780]">
            {periodType === 'uge' ? (
              <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-0.5 text-[#16165A]">
                <span className="font-semibold">Uge:</span>
                <select
                  aria-label="Vælg uge"
                  value={subPeriod}
                  onChange={(e) => setSubPeriod(e.target.value)}
                  className="cursor-pointer bg-transparent font-medium text-[#16165A] focus:outline-none"
                >
                  <option value="uge-45">Uge 45 (2.–8. nov)</option>
                  <option value="uge-44">Uge 44 (26. okt – 1. nov)</option>
                </select>
              </label>
            ) : periodType === 'valgfri' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-0.5 text-[#16165A]">
                  <span className="font-semibold">Fra:</span>
                  <input
                    type="date"
                    aria-label="Startdato for varmekort"
                    min="2026-10-19"
                    max="2026-11-08"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="bg-transparent font-medium text-[#16165A] focus:outline-none"
                  />
                </label>
                <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-0.5 text-[#16165A]">
                  <span className="font-semibold">Til:</span>
                  <input
                    type="date"
                    aria-label="Slutdato for varmekort"
                    min="2026-10-19"
                    max="2026-11-08"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="bg-transparent font-medium text-[#16165A] focus:outline-none"
                  />
                </label>
              </div>
            ) : (
              <span className="inline-flex items-center rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-0.5 font-medium text-[#16165A]">
                Periode: {matrix.periodLabel}
              </span>
            )}

            <span>
              Visning:{' '}
              {periodOptions.map((opt, idx) => (
                <span key={opt.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setPeriodType(opt.id);
                      if (opt.id === 'uge') setSubPeriod('uge-45');
                    }}
                    className={`hover:underline ${
                      periodType === opt.id
                        ? 'font-bold text-[#16165A] underline'
                        : 'text-[#5E6780]'
                    }`}
                  >
                    {opt.label}
                  </button>
                  {idx < periodOptions.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </span>
          </div>
        )}

        {noDataDepartment ? (
          <div className="rounded-md bg-[#F4F6FB] p-4 text-center text-[12px] text-[#5E6780]">
            {DEPARTMENT_MAP[noDataDepartment].name} · Ingen data i
            demoversionen.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-[3px]">
              <thead>
                <tr className="text-[11px] font-medium text-[#647087]">
                  <th className="w-9 text-left font-medium" />
                  {matrix.slots.map((slot) => (
                    <th key={slot} className="pb-0.5 text-center font-medium">
                      {slot}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.days.map((day) => (
                  <tr key={day.key}>
                    <td
                      className={`pr-1.5 font-medium text-[#5E6780] ${
                        isPresentation ? 'text-[13px]' : 'text-[11.5px]'
                      }`}
                    >
                      {day.label}
                    </td>
                    {day.values.map((val, idx) => {
                      const style = getHeatmapCellStyle(val, maxValue);
                      return (
                        <td
                          key={matrix.slots[idx]}
                          style={style}
                          className={`rounded-[3px] text-center tabular-nums ${
                            isPresentation
                              ? 'h-9 text-[13.5px]'
                              : 'h-7 text-[11.5px]'
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!noDataDepartment && (
        <div
          className={`mt-2.5 flex items-center rounded border-l-4 border-[#E5A910] bg-[#FEF8E7] px-3 py-1.5 text-[#16165A] ${
            isPresentation ? 'text-[13px]' : 'text-[11.5px]'
          }`}
        >
          {totalContacts > 0 ? (
            <span>
              <strong className="font-bold">Flest opnåede kontakter:</strong>{' '}
              {bestDayName} kl. {bestSlot} med {maxValue} kontaktede kunder ({totalContacts}{' '}
              i alt i perioden).
            </span>
          ) : (
            <span>
              Ingen registrerede kontakter for de valgte filtre i perioden.
            </span>
          )}
        </div>
      )}
    </section>
  );
}

export function SupplerendeKanalCard({
  filters,
  targets,
  isPresentation = false,
}: SupplerendeCardProps) {
  const metrics = computeMonthlyMetrics(filters, targets);

  if (metrics.noDataDepartment) {
    const dept = DEPARTMENT_MAP[metrics.noDataDepartment];
    return (
      <section className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
        <h2 className="mb-2 text-[12px] font-bold text-[#16165A]">
          Bookinger fordelt på kanal
        </h2>
        <div className="rounded-md bg-[#F4F6FB] p-4 text-center text-[12px] text-[#5E6780]">
          {dept.name} · Ingen data i demoversionen.
        </div>
      </section>
    );
  }

  const total = metrics.totalBooked;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const segments = metrics.channels
    .filter((ch) => ch.count > 0)
    .map((ch) => {
      const fraction = total > 0 ? ch.count / total : 0;
      const dashLength = fraction * circumference;
      const dashOffset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;
      return {
        ...ch,
        dashLength,
        dashOffset,
      };
    });

  return (
    <section className="flex flex-col justify-between rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <h2
            className={`font-bold text-[#16165A] ${
              isPresentation ? 'text-[14px]' : 'text-[12px]'
            }`}
          >
            Bookinger fordelt på kanal · {capitalizeFirst(metrics.monthLabel)}
          </h2>
          <TooltipInfo
            label="Forklaring på kanalfordeling"
            text="Fordelingen viser bookede forundersøgelser pr. kanal i den valgte måned."
          />
        </div>

        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div className="relative flex shrink-0 items-center justify-center">
            <svg
              width={isPresentation ? 170 : 140}
              height={isPresentation ? 170 : 140}
              viewBox="0 0 120 120"
              role="img"
              aria-label={`Kanalfordeling: ${total} bookinger i alt`}
            >
              {total === 0 ? (
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#E2E6F0"
                  strokeWidth="22"
                />
              ) : (
                segments.map((seg) => (
                  <circle
                    key={seg.id}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="22"
                    strokeDasharray={`${seg.dashLength} ${circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    transform="rotate(-90 60 60)"
                  />
                ))
              )}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={`font-extrabold leading-none text-[#16165A] tabular-nums ${
                  isPresentation ? 'text-[24px]' : 'text-[20px]'
                }`}
              >
                {total}
              </span>
              <span className="mt-0.5 text-[10px] text-[#647087]">
                bookinger
              </span>
            </div>
          </div>

          <div className="w-full flex-1">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                  <th className="py-1 font-medium">Kanal</th>
                  <th className="py-1 text-right font-medium">Antal</th>
                  <th className="py-1 text-right font-medium">%</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y divide-[#EEF1F7] ${
                  isPresentation ? 'text-[13px]' : 'text-[11.5px]'
                }`}
              >
                {metrics.channels.map((ch) => (
                  <tr key={ch.id}>
                    <td className="py-1 font-medium text-[#1E2440]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: ch.color }}
                        />
                        {ch.label}
                      </span>
                    </td>
                    <td className="py-1 text-right font-semibold text-[#16165A] tabular-nums">
                      {ch.count}
                    </td>
                    <td className="py-1 text-right text-[#5E6780] tabular-nums">
                      {ch.percent} %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <p className="mt-2 text-[10.5px] text-[#7A8299]">
        Bookinger fordelt på kanal i {metrics.monthLabel}.
      </p>
    </section>
  );
}

export function SupplerendeKapacitetCard({
  filters,
  targets,
  isPresentation = false,
}: SupplerendeCardProps) {
  const metrics = computeMonthlyMetrics(filters, targets);

  return (
    <section className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
      <div className="mb-1.5 flex items-center gap-1.5">
        <h2
          className={`font-bold text-[#16165A] ${
            isPresentation ? 'text-[14px]' : 'text-[12px]'
          }`}
        >
          Bookingkapacitet · {capitalizeFirst(metrics.monthLabel)}
        </h2>
        <TooltipInfo
          label="Forklaring på bookingkapacitet"
          text="Viser udbudte forundersøgelsestider, bookede tider, resterende tider og belægning. Adskilt fra målsætninger."
        />
      </div>

      {metrics.noDataDepartment ? (
        <div className="mt-2 rounded-md bg-[#F4F6FB] p-4 text-center text-[12px] text-[#5E6780]">
          {DEPARTMENT_MAP[metrics.noDataDepartment].name} · Ingen data i
          demoversionen.
        </div>
      ) : metrics.capacity.capacityLimitedByFilters ? (
        <div className="mt-2 rounded-md border border-[#E5E8F2] bg-[#FAFBFD] p-4 text-[12px] text-[#3B4259]">
          <p className="font-semibold text-[#16165A]">
            Ikke opdelt på valgte filtre
          </p>
          <p className="mt-1 text-[11.5px] text-[#5E6780]">
            Udbudt bookingkapacitet opgøres samlet pr. afdeling og kan ikke
            opdeles på ydelse, kanal eller medarbejder. Bookede forundersøgelser
            for de valgte filtre er{' '}
            <strong className="text-[#16165A]">
              {metrics.capacity.totalBooket}
            </strong>
            .
          </p>
        </div>
      ) : (
        <>
          <div
            className={`mb-2.5 grid grid-cols-4 gap-2 rounded-md border border-[#E8ECF5] bg-[#F6F8FC] px-3 py-2 text-center ${
              isPresentation ? 'text-[13px]' : 'text-[11.5px]'
            }`}
          >
            <div>
              <div className="text-[10.5px] text-[#5E6780]">Tider i alt</div>
              <div className="font-bold text-[#16165A] tabular-nums">
                {metrics.capacity.totalTiderIAlt}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-[#5E6780]">Booket</div>
              <div className="font-bold text-[#16165A] tabular-nums">
                {metrics.capacity.totalBooket}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-[#5E6780]">Resterende</div>
              <div className="font-bold text-[#16165A] tabular-nums">
                {metrics.capacity.totalResterende}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-[#5E6780]">Belægning</div>
              <div className="font-bold text-[#16165A] tabular-nums">
                {metrics.capacity.totalBelaegningPercent} %
              </div>
            </div>
          </div>

          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                <th className="py-1 font-medium">Afdeling</th>
                <th className="w-[26%] py-1 pr-2 font-medium">Belægning</th>
                <th className="py-1 text-center font-medium">Tider i alt</th>
                <th className="py-1 text-center font-medium">Booket</th>
                <th className="py-1 text-center font-medium">Resterende</th>
                <th className="py-1 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-[#EEF1F7] ${
                isPresentation ? 'text-[13px]' : 'text-[11.5px]'
              }`}
            >
              {metrics.capacity.rows.map((row) => (
                <tr key={row.id}>
                  <td className="py-1.5 font-medium text-[#1E2440]">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.name}
                    </span>
                  </td>
                  <td className="py-1.5 pr-2">
                    {row.belaegningPercent !== null ? (
                      <div className="h-[8px] w-full rounded-full bg-[#EEF1F7]">
                        <div
                          className="h-[8px] rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, row.belaegningPercent)}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-1.5 text-center text-[#1E2440] tabular-nums">
                    {row.tiderIAlt ?? 'Ingen data'}
                  </td>
                  <td className="py-1.5 text-center font-semibold text-[#16165A] tabular-nums">
                    {row.booket ?? '—'}
                  </td>
                  <td className="py-1.5 text-center text-[#1E2440] tabular-nums">
                    {row.resterende ?? '—'}
                  </td>
                  <td className="py-1.5 text-right font-semibold text-[#16165A] tabular-nums">
                    {row.belaegningPercent !== null
                      ? `${row.belaegningPercent} %`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

export function SupplerendeAfvisningerCard({
  filters,
  targets,
  isPresentation = false,
}: SupplerendeCardProps) {
  const [localDept, setLocalDept] = useState<DepartmentId | 'alle'>('alle');
  const effectiveDept =
    filters.afdeling !== 'alle' ? filters.afdeling : localDept;

  const metrics = computeMonthlyMetrics(filters, targets, effectiveDept);
  const maxRejCount = Math.max(
    1,
    ...metrics.monthlyRejections.rows.map((r) => r.count),
  );
  const barColors = ['#3F46B5', '#4E55C1', '#6369CC', '#7F85D8', '#9B9FE2'];

  return (
    <section className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
      <div className="mb-2 flex items-center gap-1.5">
        <h2
          className={`font-bold text-[#16165A] ${
            isPresentation ? 'text-[14px]' : 'text-[12px]'
          }`}
        >
          Afvisningsårsager · Forundersøgelse ·{' '}
          {capitalizeFirst(metrics.monthLabel)}
        </h2>
        <TooltipInfo
          label="Forklaring på afvisningsårsager"
          text="De fem navngivne årsager summer til 110 ud af 118 samlede afvisninger i referencearket. De 8 resterende poster vises som uklassificerede demoposter."
        />
      </div>

      {!isPresentation && (
        <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#5E6780]">
          <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-0.5 text-[#16165A]">
            <span className="font-semibold">Afdeling:</span>
            <select
              aria-label="Lokal afdelingsfiltrering for afvisningsårsager"
              value={effectiveDept}
              disabled={filters.afdeling !== 'alle'}
              onChange={(e) =>
                setLocalDept(e.target.value as DepartmentId | 'alle')
              }
              className="cursor-pointer bg-transparent font-medium text-[#16165A] focus:outline-none disabled:cursor-not-allowed disabled:opacity-70"
            >
              <option value="alle">Alle</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {metrics.noDataDepartment ||
      (effectiveDept !== 'alle' && !DEPARTMENT_MAP[effectiveDept].hasData) ? (
        <div className="rounded-md bg-[#F4F6FB] p-4 text-center text-[12px] text-[#5E6780]">
          {
            DEPARTMENT_MAP[
              metrics.noDataDepartment ?? (effectiveDept as DepartmentId)
            ].name
          }{' '}
          · Ingen data i demoversionen.
        </div>
      ) : (
        <>
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                <th className="py-1 pr-2 font-medium">Årsag</th>
                <th className="w-[34%] py-1 pr-2 font-medium">Fordeling</th>
                <th className="w-12 py-1 text-right font-medium">Antal</th>
                <th className="w-12 py-1 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-[#EEF1F7] ${
                isPresentation ? 'text-[13px]' : 'text-[11.5px]'
              }`}
            >
              {metrics.monthlyRejections.rows.map((row, idx) => {
                const widthPct = Math.round((row.count / maxRejCount) * 100);
                return (
                  <tr key={row.reason}>
                    <td className="py-1.5 pr-2 font-medium text-[#1E2440]">
                      {row.reason}
                    </td>
                    <td className="py-1.5 pr-2">
                      <div className="h-[7px] w-full rounded-full bg-[#F1F3F9]">
                        <div
                          className="h-[7px] rounded-full transition-all"
                          style={{
                            width: `${widthPct}%`,
                            backgroundColor:
                              barColors[idx % barColors.length],
                          }}
                        />
                      </div>
                    </td>
                    <td className="py-1.5 text-right font-semibold text-[#16165A] tabular-nums">
                      {row.count}
                    </td>
                    <td className="py-1.5 text-right text-[#5E6780] tabular-nums">
                      {row.percent} %
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 text-[10.5px] text-[#7A8299]">
            {metrics.monthlyRejections.total} afviste leads i alt
            {metrics.monthlyRejections.unclassifiedCount > 0
              ? ` (${metrics.monthlyRejections.classifiedTotal} klassificerede + ${metrics.monthlyRejections.unclassifiedCount} uklassificerede demoposter)`
              : ''}
            . Rangeret efter antal. Procenter er afrundet.
          </p>
        </>
      )}
    </section>
  );
}

export function SupplerendeTelefoniCard({
  filters,
  isPresentation = false,
}: Pick<SupplerendeCardProps, 'filters' | 'isPresentation'>) {
  const tel = computeTelephonySnapshot(filters);

  return (
    <section className="rounded-lg border border-[#E2E6F0] bg-white px-4 py-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2
            className={`font-bold text-[#16165A] ${
              isPresentation ? 'text-[14px]' : 'text-[12px]'
            }`}
          >
            Telefoni · I dag
          </h2>
          <TooltipInfo
            label="Forklaring på telefonioversigt"
            text="Illustrativt øjebliksbillede fra telefoni (fiktive demotal). Adskilt fra lead-opkaldsforsøg i Dagsoverblikket."
          />
        </div>
        <span className="text-[10.5px] text-[#647087]">
          {tel.snapshotTimeLabel}
        </span>
      </div>

      {tel.noDataDepartment ? (
        <div className="mt-2 rounded-md bg-[#F4F6FB] p-4 text-center text-[12px] text-[#5E6780]">
          {DEPARTMENT_MAP[tel.noDataDepartment].name} · Ingen data i
          demoversionen.
        </div>
      ) : (
        <>
          <div className="mb-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Indgående opkald', value: tel.inbound },
              { label: 'Udgående opkald', value: tel.outbound },
              { label: 'Tabte opkald', value: tel.missed },
              { label: 'I kø', value: tel.inQueue },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-md border border-[#E8ECF5] bg-[#F6F8FC] px-3 py-2 text-center"
              >
                <div
                  className={`font-extrabold leading-tight text-[#16165A] tabular-nums ${
                    isPresentation ? 'text-[22px]' : 'text-[19px]'
                  }`}
                >
                  {item.value}
                </div>
                <div className="mt-0.5 text-[10.5px] text-[#5E6780]">
                  {item.label}
                </div>
              </div>
            ))}
          </div>

          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#E5E8F2] text-left text-[11px] font-medium text-[#647087]">
                <th className="py-1 font-medium">Afdeling</th>
                <th className="py-1 text-center font-medium">Indgående</th>
                <th className="py-1 text-center font-medium">Udgående</th>
                <th className="py-1 text-center font-medium">Tabte</th>
                <th className="py-1 text-right font-medium">I kø</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-[#EEF1F7] ${
                isPresentation ? 'text-[13px]' : 'text-[11.5px]'
              }`}
            >
              {tel.byDepartment.map((row) => (
                <tr key={row.id}>
                  <td className="py-1 font-medium text-[#1E2440]">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.name}
                    </span>
                  </td>
                  <td className="py-1 text-center font-semibold text-[#16165A] tabular-nums">
                    {row.inbound}
                  </td>
                  <td className="py-1 text-center text-[#1E2440] tabular-nums">
                    {row.outbound}
                  </td>
                  <td className="py-1 text-center text-[#1E2440] tabular-nums">
                    {row.missed}
                  </td>
                  <td className="py-1 text-right text-[#1E2440] tabular-nums">
                    {row.inQueue}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-1.5 text-[10.5px] text-[#7A8299]">
            {tel.hasUnsupportedFilters
              ? 'Telefoni opdeles kun på afdeling (filtre for ydelse, kanal og medarbejder gælder ikke her).'
              : 'Viser telefonisystemets trafik for dagen. Slået fra på storskærm som standard.'}
          </p>
        </>
      )}
    </section>
  );
}

export function SupplerendeStatistikView({
  filters,
  targets,
}: Omit<SupplerendeCardProps, 'isPresentation'>) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <SupplerendeTidspunktCard filters={filters} />
        <SupplerendeKanalCard filters={filters} targets={targets} />
        <SupplerendeKapacitetCard filters={filters} targets={targets} />
        <SupplerendeAfvisningerCard filters={filters} targets={targets} />
      </div>
      <SupplerendeTelefoniCard filters={filters} />
    </div>
  );
}

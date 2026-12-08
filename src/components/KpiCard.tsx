import type { PerformanceStatus } from '../types/dashboard';

export type AccentTone = 'yellow' | 'green' | 'red' | 'neutral';

interface KpiCardProps {
  title: string;
  primaryValue: string | number;
  secondaryValue?: string;
  accentTone?: AccentTone;
  status?: PerformanceStatus | null;
  badgeText?: string;
  subText?: string;
  extraLine?: string;
  emphasized?: boolean;
  isPresentation?: boolean;
}

const ACCENT_COLOR: Record<AccentTone, string> = {
  yellow: 'bg-[#E5A910]',
  green: 'bg-[#1E8E4E]',
  red: 'bg-[#D9463E]',
  neutral: 'bg-[#94A3B8]',
};

const BADGE_CLASSES: Record<PerformanceStatus, string> = {
  'Høj målopfyldelse': 'bg-[#1E8E4E] text-white',
  'Moderat målopfyldelse': 'bg-[#E5A910] text-[#16165A]',
  'Lav målopfyldelse': 'bg-[#D9463E] text-white',
};

export function statusToAccentTone(
  status: PerformanceStatus | null | undefined,
): AccentTone {
  if (status === 'Høj målopfyldelse') return 'green';
  if (status === 'Moderat målopfyldelse') return 'yellow';
  if (status === 'Lav målopfyldelse') return 'red';
  return 'neutral';
}

export function KpiCard({
  title,
  primaryValue,
  secondaryValue,
  accentTone = 'yellow',
  status,
  badgeText,
  subText,
  extraLine,
  emphasized = false,
  isPresentation = false,
}: KpiCardProps) {
  return (
    <div
      className={`relative flex items-stretch rounded-lg border bg-white ${
        emphasized
          ? 'border-[#C5CDE3] ring-1 ring-[#16165A]/10'
          : 'border-[#E2E6F0]'
      } ${isPresentation ? 'px-3.5 py-2 2xl:px-5 2xl:py-4' : 'px-3.5 py-2.5'}`}
    >
      <div
        aria-hidden="true"
        className={`mr-3 shrink-0 rounded-full ${
          emphasized ? 'w-[5px]' : 'w-[4px]'
        } ${ACCENT_COLOR[accentTone]}`}
      />
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div
          className={`${emphasized ? 'font-bold' : 'font-semibold'} text-[#16165A] ${
            isPresentation ? 'text-[12.5px] 2xl:text-[15.5px]' : 'text-[12.5px]'
          }`}
        >
          {title}
        </div>
        <div className="my-0.5 flex items-baseline gap-1.5">
          <span
            className={`font-extrabold leading-none tracking-tight text-[#16165A] tabular-nums ${
              isPresentation ? 'text-[26px] 2xl:text-[38px]' : 'text-[26px]'
            }`}
          >
            {primaryValue}
          </span>
          {secondaryValue && (
            <span
              className={`font-medium text-[#647087] tabular-nums ${
                isPresentation ? 'text-[14px] 2xl:text-[20px]' : 'text-[14px]'
              }`}
            >
              {secondaryValue}
            </span>
          )}
        </div>
        {extraLine && (
          <div
            className={`mb-0.5 font-semibold text-[#3B4259] tabular-nums ${
              isPresentation ? 'text-[11px] 2xl:text-[13px]' : 'text-[11px]'
            }`}
          >
            {extraLine}
          </div>
        )}
        <div className="mt-0.5 min-h-[18px]">
          {badgeText && status ? (
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 font-semibold leading-tight tabular-nums ${
                isPresentation ? 'text-[10.5px] 2xl:text-[12.5px]' : 'text-[10.5px]'
              } ${BADGE_CLASSES[status]}`}
            >
              {badgeText}
            </span>
          ) : badgeText ? (
            <span
              className={`inline-block rounded-full bg-[#E8ECF5] px-2.5 py-0.5 font-semibold leading-tight text-[#475569] tabular-nums ${
                isPresentation ? 'text-[10.5px] 2xl:text-[12.5px]' : 'text-[10.5px]'
              }`}
            >
              {badgeText}
            </span>
          ) : subText ? (
            <p
              className={`leading-snug text-[#647087] ${
                isPresentation ? 'text-[11px] 2xl:text-[13px]' : 'text-[11px]'
              }`}
            >
              {subText}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

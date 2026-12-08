import { Info } from 'lucide-react';
import { useState } from 'react';

interface TooltipInfoProps {
  text: string;
  label?: string;
}

export function TooltipInfo({
  text,
  label = 'Forklaring',
}: TooltipInfoProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#647087] hover:bg-[#E8ECF5] hover:text-[#16165A] focus-visible:outline-2 focus-visible:outline-[#16165A]"
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-1.5 w-64 -translate-x-1/2 rounded-md border border-[#D4DAE8] bg-[#16165A] px-2.5 py-2 text-[11px] font-normal leading-snug text-white shadow-md"
        >
          {text}
        </span>
      )}
    </span>
  );
}

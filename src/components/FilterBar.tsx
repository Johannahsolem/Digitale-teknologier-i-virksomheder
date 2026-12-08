import {
  AVAILABLE_DEMO_DATES,
  AVAILABLE_DEMO_MONTHS,
  CHANNELS,
  DEPARTMENTS,
  SELLERS,
  SERVICES,
} from '../data/referenceConfig';
import type {
  AdminPageId,
  ChannelId,
  DepartmentId,
  FilterState,
  SellerName,
  ServiceId,
} from '../types/dashboard';
import { hasSecondaryDimensionFilters } from '../utils/calculations';

interface FilterBarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  activePage: AdminPageId;
}

export function FilterBar({
  filters,
  onChange,
  activePage,
}: FilterBarProps) {
  const showDateSelector =
    activePage === 'dagsoverblik' || activePage === 'forbedringspunkter';
  const showMonthSelector =
    activePage === 'maanedsoverblik' ||
    activePage === 'supplerende' ||
    activePage === 'forbedringspunkter';
  const hasActiveSecondary = hasSecondaryDimensionFilters(filters);

  const resetSecondary = () => {
    onChange({
      ...filters,
      ydelse: 'alle',
      kanal: 'alle',
      afdeling: 'alle',
      medarbejder: 'alle',
    });
  };

  return (
    <div
      role="region"
      aria-label="Global filtrering"
      className="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-lg border border-[#E2E6F0] bg-white px-3 py-1.5 text-[12px]"
    >
      <span className="font-bold text-[#16165A]">Filtrér:</span>

      <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-1 text-[#16165A]">
        <span className="text-[#5E6780]">Ydelse:</span>
        <select
          aria-label="Filtrér efter ydelse"
          value={filters.ydelse}
          onChange={(e) =>
            onChange({
              ...filters,
              ydelse: e.target.value as ServiceId | 'alle',
            })
          }
          className="cursor-pointer bg-transparent font-semibold text-[#16165A] focus:outline-none"
        >
          <option value="alle">Alle</option>
          {SERVICES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-1 text-[#16165A]">
        <span className="text-[#5E6780]">Kanal:</span>
        <select
          aria-label="Filtrér efter kanal"
          value={filters.kanal}
          onChange={(e) =>
            onChange({
              ...filters,
              kanal: e.target.value as ChannelId | 'alle',
            })
          }
          className="cursor-pointer bg-transparent font-semibold text-[#16165A] focus:outline-none"
        >
          <option value="alle">Alle</option>
          {CHANNELS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-1 text-[#16165A]">
        <span className="text-[#5E6780]">Afdeling:</span>
        <select
          aria-label="Filtrér efter afdeling"
          value={filters.afdeling}
          onChange={(e) =>
            onChange({
              ...filters,
              afdeling: e.target.value as DepartmentId | 'alle',
            })
          }
          className="cursor-pointer bg-transparent font-semibold text-[#16165A] focus:outline-none"
        >
          <option value="alle">Alle</option>
          {DEPARTMENTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-1 text-[#16165A]">
        <span className="text-[#5E6780]">Medarbejder:</span>
        <select
          aria-label="Filtrér efter medarbejder"
          value={filters.medarbejder}
          onChange={(e) =>
            onChange({
              ...filters,
              medarbejder: e.target.value as SellerName | 'alle',
            })
          }
          className="cursor-pointer bg-transparent font-semibold text-[#16165A] focus:outline-none"
        >
          <option value="alle">Alle</option>
          {SELLERS.map((seller) => (
            <option key={seller} value={seller}>
              {seller}
            </option>
          ))}
        </select>
      </label>

      {showDateSelector && (
        <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-1 text-[#16165A]">
          <span className="text-[#5E6780]">Dato:</span>
          <select
            aria-label="Vælg dato"
            value={filters.dato}
            onChange={(e) =>
              onChange({
                ...filters,
                dato: e.target.value,
              })
            }
            className="cursor-pointer bg-transparent font-semibold text-[#16165A] focus:outline-none"
          >
            {AVAILABLE_DEMO_DATES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {showMonthSelector && (
        <label className="inline-flex items-center gap-1 rounded border border-[#D8DCE8] bg-[#FAFBFD] px-2 py-1 text-[#16165A]">
          <span className="text-[#5E6780]">Måned:</span>
          <select
            aria-label="Vælg måned"
            value={filters.maaned}
            onChange={(e) =>
              onChange({
                ...filters,
                maaned: e.target.value,
              })
            }
            className="cursor-pointer bg-transparent font-semibold text-[#16165A] focus:outline-none"
          >
            {AVAILABLE_DEMO_MONTHS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {hasActiveSecondary && (
        <button
          type="button"
          onClick={resetSecondary}
          className="ml-auto rounded border border-[#D0D5E4] bg-[#F4F6FB] px-2.5 py-1 text-[11.5px] font-medium text-[#16165A] hover:bg-[#E7EBF6] focus-visible:outline-2 focus-visible:outline-[#16165A]"
        >
          Nulstil filtre
        </button>
      )}
    </div>
  );
}

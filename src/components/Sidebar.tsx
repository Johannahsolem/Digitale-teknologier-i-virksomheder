import type { AdminPageId } from '../types/dashboard';

interface SidebarProps {
  activePage: AdminPageId;
  onSelectPage: (page: AdminPageId) => void;
}

const NAV_ITEMS: { id: AdminPageId; label: string }[] = [
  { id: 'dagsoverblik', label: 'Dagsoverblik' },
  { id: 'maanedsoverblik', label: 'Månedsoverblik' },
  { id: 'supplerende', label: 'Supplerende statistik' },
  { id: 'forbedringspunkter', label: 'Forbedringspunkter' },
  { id: 'indstillinger', label: 'Indstillinger' },
];

export function Sidebar({ activePage, onSelectPage }: SidebarProps) {
  return (
    <aside
      aria-label="Hovednavigation"
      className="flex w-full shrink-0 flex-col bg-[#16165A] p-3 text-white md:w-[196px] md:rounded-l-lg"
    >
      <nav className="flex flex-row gap-1 overflow-x-auto md:flex-col md:gap-1">
        {NAV_ITEMS.map((item) => {
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPage(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`whitespace-nowrap rounded-md px-3 py-2 text-left text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                active
                  ? 'bg-[#393982] font-semibold text-white'
                  : 'text-[#D6D8EC] hover:bg-[#272770] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

import { Monitor } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FilterBar } from './components/FilterBar';
import { Sidebar } from './components/Sidebar';
import { StorskarmView } from './components/StorskarmView';
import { DagsoverblikView } from './components/views/DagsoverblikView';
import { ForbedringspunkterView } from './components/views/ForbedringspunkterView';
import { IndstillingerView } from './components/views/IndstillingerView';
import { MaanedsoverblikView } from './components/views/MaanedsoverblikView';
import { SupplerendeStatistikView } from './components/views/SupplerendeStatistikView';
import { DAY_INFO_LABELS, MONTHLY_SNAPSHOTS } from './data/demoDataset';
import { DEFAULT_VISIBILITY } from './data/referenceConfig';
import type { AdminPageId } from './types/dashboard';
import { useAdminFilters, useSharedSettings } from './utils/storageSync';

function isPresentationRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('mode') === 'storskarm' ||
    window.location.pathname.endsWith('/storskarm')
  );
}

export default function App() {
  const [sharedSettings, updateSharedSettings, resetToDefaults] =
    useSharedSettings();
  const [adminFilters, updateAdminFilters] = useAdminFilters();
  const [activePage, setActivePage] = useState<AdminPageId>('dagsoverblik');
  const [isStorskarm, setIsStorskarm] = useState<boolean>(() =>
    isPresentationRoute(),
  );

  useEffect(() => {
    const onPopState = () => setIsStorskarm(isPresentationRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title = isStorskarm
      ? 'OLCEA Storskærm · Demoversion'
      : 'OLCEA Dashboard · Demoversion';
  }, [isStorskarm]);

  if (isStorskarm) {
    return <StorskarmView settings={sharedSettings} />;
  }

  const dailyLabel =
    DAY_INFO_LABELS[adminFilters.dato]?.dateLabel ?? 'Fredag 6. november';
  const monthlyLabel =
    MONTHLY_SNAPSHOTS[adminFilters.maaned]?.monthLabel ?? 'november 2026';

  const headerInfo = (() => {
    switch (activePage) {
      case 'dagsoverblik':
        return {
          title: 'Dagsoverblik',
          subtitle: `${dailyLabel} · fiktive demotal`,
        };
      case 'maanedsoverblik':
        return {
          title: `Månedsoverblik · ${monthlyLabel}`,
          subtitle:
            'Mål sættes manuelt pr. måned i Indstillinger · fiktive demotal',
        };
      case 'supplerende':
        return {
          title: 'Supplerende statistik',
          subtitle:
            'Kontakttidspunkter, kanaler, bookingkapacitet, afvisningsårsager og telefoni · kan tilvælges til storskærm',
        };
      case 'forbedringspunkter':
        return {
          title: 'Forbedringspunkter · GAI-rapporter',
          subtitle:
            'Generativ AI-analyse af forbedringspunkter ud fra aktive filtre og mål · udtræk, eksportér eller træk rapporter tilbage',
        };
      case 'indstillinger':
        return {
          title: 'Indstillinger',
          subtitle:
            'Mål, farver, storskærmsvisning og afdelinger · gemmes lokalt og opdaterer storskærmen med det samme',
        };
    }
  })();

  // In Administration, all analytics and employee sections remain visible
  const adminVisibility = {
    ...DEFAULT_VISIBILITY,
    dagsMedarbejdere: true,
    dagsLeadStatus: true,
    maanedMedarbejdere: true,
    maanedStatusFarver: sharedSettings.visibility.maanedStatusFarver,
    maanedBookingkapacitet: false,
    maanedAfvisningsaarsager: false,
  };

  const storskarmHref = '?mode=storskarm';

  return (
    <div className="min-h-screen bg-[#F1F3F9] px-3 py-3 sm:px-5 sm:py-4">
      <div className="mx-auto max-w-[1440px]">
        {/* Top Page Title + Storskærm Button */}
        <header className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-extrabold leading-tight text-[#16165A] sm:text-[22px]">
              {headerInfo.title}
            </h1>
            <p className="mt-0.5 text-[12px] text-[#5E6780]">
              {headerInfo.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] font-medium text-[#647087]">
              Demoversion · Fiktive data
            </span>
            <a
              href={storskarmHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#16165A] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#272770] focus-visible:outline-2 focus-visible:outline-[#16165A]"
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              Storskærm
            </a>
          </div>
        </header>

        {/* Global Filter Bar (hidden on Indstillinger where storskærm filters live) */}
        {activePage !== 'indstillinger' && (
          <div className="mb-3">
            <FilterBar
              filters={adminFilters}
              onChange={updateAdminFilters}
              activePage={activePage}
            />
          </div>
        )}

        {/* Main Shell: Sidebar + Content Canvas */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-[#E2E6F0] bg-[#F4F6FB] md:flex-row">
          <Sidebar activePage={activePage} onSelectPage={setActivePage} />

          <main className="min-w-0 flex-1 p-3.5">
            {activePage === 'dagsoverblik' && (
              <DagsoverblikView
                filters={adminFilters}
                targets={sharedSettings.targets}
                visibility={adminVisibility}
              />
            )}

            {activePage === 'maanedsoverblik' && (
              <MaanedsoverblikView
                filters={adminFilters}
                targets={sharedSettings.targets}
                visibility={adminVisibility}
              />
            )}

            {activePage === 'supplerende' && (
              <SupplerendeStatistikView
                filters={adminFilters}
                targets={sharedSettings.targets}
              />
            )}

            {activePage === 'forbedringspunkter' && (
              <ForbedringspunkterView
                filters={adminFilters}
                targets={sharedSettings.targets}
              />
            )}

            {activePage === 'indstillinger' && (
              <IndstillingerView
                settings={sharedSettings}
                onUpdateSettings={updateSharedSettings}
                onResetDefaults={resetToDefaults}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

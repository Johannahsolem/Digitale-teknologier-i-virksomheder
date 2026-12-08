import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CHANNEL_MAP,
  DEPARTMENT_MAP,
  SERVICE_MAP,
} from '../data/referenceConfig';
import { DAY_INFO_LABELS, MONTHLY_SNAPSHOTS } from '../data/demoDataset';
import type {
  PresentationScreenId,
  SharedDashboardSettings,
} from '../types/dashboard';
import { isDefaultScope } from '../utils/calculations';
import { DagsoverblikView } from './views/DagsoverblikView';
import { MaanedsoverblikView } from './views/MaanedsoverblikView';
import {
  SupplerendeAfvisningerCard,
  SupplerendeKanalCard,
  SupplerendeKapacitetCard,
  SupplerendeTelefoniCard,
  SupplerendeTidspunktCard,
} from './views/SupplerendeStatistikView';

interface StorskarmViewProps {
  settings: SharedDashboardSettings;
}

export function StorskarmView({ settings }: StorskarmViewProps) {
  const { targets, visibility, presentationFilters } = settings;

  const enabledScreens = useMemo<PresentationScreenId[]>(() => {
    const list: PresentationScreenId[] = [];
    if (visibility.visDagsoverblik) list.push('dagsoverblik');
    if (visibility.visMaanedsoverblik) list.push('maanedsoverblik');
    if (visibility.visSupplerendeTidspunkt) list.push('supplerende_tidspunkt');
    if (visibility.visSupplerendeKanal) list.push('supplerende_kanal');
    if (visibility.visSupplerendeKapacitetAfvisninger) {
      list.push('supplerende_kapacitet_afvisninger');
    }
    if (visibility.visSupplerendeTelefoni) list.push('supplerende_telefoni');
    return list;
  }, [visibility]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const safeIndex =
    enabledScreens.length > 0 ? activeIndex % enabledScreens.length : 0;
  const currentScreen = enabledScreens[safeIndex] ?? null;

  useEffect(() => {
    if (
      !visibility.automatiskRotation ||
      paused ||
      enabledScreens.length <= 1
    ) {
      return;
    }
    const intervalMs = visibility.rotationsIntervalSekunder * 1000;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % enabledScreens.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    visibility.automatiskRotation,
    visibility.rotationsIntervalSekunder,
    paused,
    enabledScreens.length,
  ]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () =>
      document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted in embedded preview contexts
    }
  };

  const dailyLabel =
    DAY_INFO_LABELS[presentationFilters.dato]?.dateLabel ??
    'Fredag 6. november';
  const monthlyLabel =
    MONTHLY_SNAPSHOTS[presentationFilters.maaned]?.monthLabel ??
    'november 2026';

  const screenTitle = (() => {
    switch (currentScreen) {
      case 'dagsoverblik':
        return `Dagsoverblik · ${dailyLabel}`;
      case 'maanedsoverblik':
        return `Månedsoverblik · ${monthlyLabel}`;
      case 'supplerende_tidspunkt':
        return 'Flest opnåede kontakter';
      case 'supplerende_kanal':
        return `Bookinger fordelt på kanal · ${monthlyLabel}`;
      case 'supplerende_kapacitet_afvisninger':
        return `Bookingkapacitet og afvisningsårsager · ${monthlyLabel}`;
      case 'supplerende_telefoni':
        return 'Telefoni · i dag';
      default:
        return 'Storskærm';
    }
  })();

  const scopeParts: string[] = [];
  if (presentationFilters.ydelse !== 'alle') {
    scopeParts.push(SERVICE_MAP[presentationFilters.ydelse].label);
  }
  if (presentationFilters.kanal !== 'alle') {
    scopeParts.push(CHANNEL_MAP[presentationFilters.kanal].label);
  }
  if (presentationFilters.afdeling !== 'alle') {
    scopeParts.push(DEPARTMENT_MAP[presentationFilters.afdeling].name);
  }
  if (presentationFilters.medarbejder !== 'alle') {
    scopeParts.push(presentationFilters.medarbejder);
  }
  const hasCustomScope = !isDefaultScope(presentationFilters);

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F1F3F9] px-4 py-2 lg:h-screen lg:overflow-hidden 2xl:px-7 2xl:py-5">
      {/* Discreet Presentation Header */}
      <header className="mb-1.5 flex flex-wrap items-center justify-between gap-3 2xl:mb-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h1 className="text-[18px] font-extrabold leading-tight text-[#16165A] 2xl:text-[26px]">
            {screenTitle}
          </h1>
          <span className="text-[11px] text-[#5E6780] 2xl:text-[13px]">
            Demoversion · Fiktive data
          </span>
          {hasCustomScope && (
            <span className="text-[11px] font-semibold text-[#16165A] 2xl:text-[13px]">
              · Afgrænset visning: {scopeParts.join(' / ')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {enabledScreens.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Forrige visning"
                onClick={() =>
                  setActiveIndex(
                    (prev) =>
                      (prev - 1 + enabledScreens.length) %
                      enabledScreens.length,
                  )
                }
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D4DAE8] bg-white text-[#16165A] hover:bg-[#E8ECF5] focus-visible:outline-2 focus-visible:outline-[#16165A]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <span className="px-1.5 text-[11.5px] font-semibold text-[#5E6780] tabular-nums">
                {safeIndex + 1} / {enabledScreens.length}
              </span>

              <button
                type="button"
                aria-label="Næste visning"
                onClick={() =>
                  setActiveIndex((prev) => (prev + 1) % enabledScreens.length)
                }
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D4DAE8] bg-white text-[#16165A] hover:bg-[#E8ECF5] focus-visible:outline-2 focus-visible:outline-[#16165A]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>

              {visibility.automatiskRotation && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="inline-flex h-7 items-center gap-1 rounded border border-[#D4DAE8] bg-white px-2.5 text-[11.5px] font-medium text-[#16165A] hover:bg-[#E8ECF5] focus-visible:outline-2 focus-visible:outline-[#16165A]"
                >
                  {paused ? (
                    <>
                      <Play className="h-3 w-3" aria-hidden="true" />
                      Genoptag
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      Pause
                    </>
                  )}
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex h-7 items-center gap-1 rounded border border-[#D4DAE8] bg-white px-2.5 text-[11.5px] font-medium text-[#16165A] hover:bg-[#E8ECF5] focus-visible:outline-2 focus-visible:outline-[#16165A]"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3 w-3" aria-hidden="true" />
                Afslut fuldskærm
              </>
            ) : (
              <>
                <Maximize2 className="h-3 w-3" aria-hidden="true" />
                Fuldskærm
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Presentation Content */}
      <main className="flex flex-1 flex-col justify-start overflow-y-auto lg:overflow-hidden">
        {currentScreen === null && (
          <div className="my-auto rounded-lg border border-[#E2E6F0] bg-white p-10 text-center">
            <h2 className="text-[18px] font-bold text-[#16165A]">
              Ingen visninger aktiveret til storskærm
            </h2>
            <p className="mt-2 text-[13px] text-[#5E6780]">
              Gå til Indstillinger → Storskærm i administrationsfanen og slå
              mindst én visning til.
            </p>
          </div>
        )}

        {currentScreen === 'dagsoverblik' && (
          <DagsoverblikView
            filters={presentationFilters}
            targets={targets}
            visibility={visibility}
            isPresentation
          />
        )}

        {currentScreen === 'maanedsoverblik' && (
          <MaanedsoverblikView
            filters={presentationFilters}
            targets={targets}
            visibility={visibility}
            isPresentation
          />
        )}

        {currentScreen === 'supplerende_tidspunkt' && (
          <div className="mx-auto w-full max-w-5xl">
            <SupplerendeTidspunktCard
              filters={presentationFilters}
              isPresentation
            />
          </div>
        )}

        {currentScreen === 'supplerende_kanal' && (
          <div className="mx-auto w-full max-w-4xl">
            <SupplerendeKanalCard
              filters={presentationFilters}
              targets={targets}
              isPresentation
            />
          </div>
        )}

        {currentScreen === 'supplerende_kapacitet_afvisninger' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SupplerendeKapacitetCard
              filters={presentationFilters}
              targets={targets}
              isPresentation
            />
            <SupplerendeAfvisningerCard
              filters={presentationFilters}
              targets={targets}
              isPresentation
            />
          </div>
        )}

        {currentScreen === 'supplerende_telefoni' && (
          <div className="mx-auto w-full max-w-4xl">
            <SupplerendeTelefoniCard
              filters={presentationFilters}
              isPresentation
            />
          </div>
        )}
      </main>
    </div>
  );
}

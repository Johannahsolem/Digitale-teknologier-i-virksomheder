import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_ADMIN_FILTERS,
  DEFAULT_SHARED_SETTINGS,
  DEFAULT_TARGETS,
} from '../data/referenceConfig';
import type {
  FilterState,
  SharedDashboardSettings,
} from '../types/dashboard';

export const SHARED_STORAGE_KEY = 'olcea-dashboard-shared-settings-v2';
export const ADMIN_FILTERS_STORAGE_KEY = 'olcea-dashboard-admin-filters-v2';
const BROADCAST_CHANNEL_NAME = 'olcea-dashboard-sync-v2';

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadSharedSettings(): SharedDashboardSettings {
  if (typeof window === 'undefined') return DEFAULT_SHARED_SETTINGS;
  const parsed = safeParse<Partial<SharedDashboardSettings>>(
    window.localStorage.getItem(SHARED_STORAGE_KEY),
    {},
  );
  const parsedTargetsByMonth = parsed.targets?.targetsByMonth ?? {};

  return {
    targets: {
      ...DEFAULT_TARGETS,
      ...(parsed.targets ?? {}),
      targetsByMonth: {
        '2026-11': {
          monthlyByService: {
            ...DEFAULT_TARGETS.targetsByMonth['2026-11'].monthlyByService,
            ...(parsedTargetsByMonth['2026-11']?.monthlyByService ?? {}),
          },
          monthlyByDepartment: {
            ...DEFAULT_TARGETS.targetsByMonth['2026-11'].monthlyByDepartment,
            ...(parsedTargetsByMonth['2026-11']?.monthlyByDepartment ?? {}),
          },
        },
        '2026-10': {
          monthlyByService: {
            ...DEFAULT_TARGETS.targetsByMonth['2026-10'].monthlyByService,
            ...(parsedTargetsByMonth['2026-10']?.monthlyByService ?? {}),
          },
          monthlyByDepartment: {
            ...DEFAULT_TARGETS.targetsByMonth['2026-10'].monthlyByDepartment,
            ...(parsedTargetsByMonth['2026-10']?.monthlyByDepartment ?? {}),
          },
        },
      },
      daily: {
        ...DEFAULT_TARGETS.daily,
        ...(parsed.targets?.daily ?? {}),
      },
      defaultThresholds: {
        ...DEFAULT_TARGETS.defaultThresholds,
        ...(parsed.targets?.defaultThresholds ?? {}),
      },
      serviceThresholds: {
        ...DEFAULT_TARGETS.serviceThresholds,
        ...(parsed.targets?.serviceThresholds ?? {}),
      },
      departmentThresholds: {
        ...DEFAULT_TARGETS.departmentThresholds,
        ...(parsed.targets?.departmentThresholds ?? {}),
      },
      departmentColors: {
        ...DEFAULT_TARGETS.departmentColors,
        ...(parsed.targets?.departmentColors ?? {}),
      },
    },
    visibility: {
      ...DEFAULT_SHARED_SETTINGS.visibility,
      ...(parsed.visibility ?? {}),
    },
    presentationFilters: {
      ...DEFAULT_SHARED_SETTINGS.presentationFilters,
      ...(parsed.presentationFilters ?? {}),
    },
    changeLog: Array.isArray(parsed.changeLog) ? parsed.changeLog : [],
  };
}

export function saveSharedSettings(next: SharedDashboardSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHARED_STORAGE_KEY, JSON.stringify(next));
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      ch.postMessage({ type: 'SETTINGS_UPDATED', payload: next });
      ch.close();
    }
  } catch {
    // Ignore storage quota / restricted context errors gracefully
  }
}

export function loadAdminFilters(): FilterState {
  if (typeof window === 'undefined') return DEFAULT_ADMIN_FILTERS;
  const parsed = safeParse<Partial<FilterState>>(
    window.sessionStorage.getItem(ADMIN_FILTERS_STORAGE_KEY),
    {},
  );
  return {
    ...DEFAULT_ADMIN_FILTERS,
    ...parsed,
  };
}

export function saveAdminFilters(filters: FilterState): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      ADMIN_FILTERS_STORAGE_KEY,
      JSON.stringify(filters),
    );
  } catch {
    // Ignore
  }
}

export function useSharedSettings(): [
  SharedDashboardSettings,
  (
    updater:
      | SharedDashboardSettings
      | ((prev: SharedDashboardSettings) => SharedDashboardSettings),
  ) => void,
  () => void,
] {
  const [settings, setSettings] = useState<SharedDashboardSettings>(() =>
    loadSharedSettings(),
  );

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === SHARED_STORAGE_KEY) {
        setSettings(loadSharedSettings());
      }
    };

    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type === 'SETTINGS_UPDATED' && event.data.payload) {
          setSettings(event.data.payload as SharedDashboardSettings);
        }
      };
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      channel?.close();
    };
  }, []);

  const updateSettings = useCallback(
    (
      updater:
        | SharedDashboardSettings
        | ((prev: SharedDashboardSettings) => SharedDashboardSettings),
    ) => {
      setSettings((prev) => {
        const next =
          typeof updater === 'function' ? updater(prev) : updater;
        saveSharedSettings(next);
        return next;
      });
    },
    [],
  );

  const resetToDefaults = useCallback(() => {
    saveSharedSettings(DEFAULT_SHARED_SETTINGS);
    setSettings(DEFAULT_SHARED_SETTINGS);
  }, []);

  return [settings, updateSettings, resetToDefaults];
}

export function useAdminFilters(): [
  FilterState,
  (updater: FilterState | ((prev: FilterState) => FilterState)) => void,
] {
  const [filters, setFilters] = useState<FilterState>(() =>
    loadAdminFilters(),
  );

  const updateFilters = useCallback(
    (updater: FilterState | ((prev: FilterState) => FilterState)) => {
      setFilters((prev) => {
        const next =
          typeof updater === 'function' ? updater(prev) : updater;
        saveAdminFilters(next);
        return next;
      });
    },
    [],
  );

  return [filters, updateFilters];
}

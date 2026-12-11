import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

export type CustomDrill = {
  id: string;
  name: string;
  intervalMs: number;
  durationSec: number;
  pointsPerHit: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type DrillInput = {
  name: string;
  intervalMs: number;
  durationSec: number;
  pointsPerHit: number;
  notes: string;
};

type DrillsContextValue = {
  drills: CustomDrill[];
  isLoading: boolean;
  error: string | null;
  refreshDrills: () => Promise<void>;
  createDrill: (input: DrillInput) => Promise<CustomDrill>;
  updateDrill: (id: string, input: DrillInput) => Promise<CustomDrill>;
  deleteDrill: (id: string) => Promise<void>;
  clearError: () => void;
};

const drillsStorageKey = 'pulsegrid.customDrills';

const starterDrills: CustomDrill[] = [
  {
    id: 'starter-warm-up',
    name: 'Morning Warm-Up',
    intervalMs: 950,
    durationSec: 20,
    pointsPerHit: 120,
    notes: 'Steady 20-second cadence to lock in accuracy.',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'starter-blitz',
    name: 'Hyper Blitz',
    intervalMs: 520,
    durationSec: 15,
    pointsPerHit: 250,
    notes: 'Short high-speed sprint for peak reflex training.',
    createdAt: '2026-01-01T08:05:00.000Z',
    updatedAt: '2026-01-01T08:05:00.000Z',
  },
];

const isCustomDrill = (value: unknown): value is CustomDrill => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    typeof item.intervalMs === 'number' &&
    Number.isFinite(item.intervalMs) &&
    item.intervalMs >= 300 &&
    typeof item.durationSec === 'number' &&
    Number.isFinite(item.durationSec) &&
    item.durationSec >= 5 &&
    typeof item.pointsPerHit === 'number' &&
    Number.isFinite(item.pointsPerHit) &&
    item.pointsPerHit >= 10 &&
    typeof item.notes === 'string' &&
    typeof item.createdAt === 'string' &&
    typeof item.updatedAt === 'string'
  );
};

const validateDrillInput = (input: DrillInput): DrillInput => {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Enter a drill name.');
  }
  if (
    !Number.isFinite(input.intervalMs) ||
    input.intervalMs < 300 ||
    input.intervalMs > 2500
  ) {
    throw new Error('Target pace must be between 300 ms and 2500 ms.');
  }
  if (
    !Number.isFinite(input.durationSec) ||
    input.durationSec < 10 ||
    input.durationSec > 120
  ) {
    throw new Error('Duration must be between 10 and 120 seconds.');
  }
  if (
    !Number.isFinite(input.pointsPerHit) ||
    input.pointsPerHit < 50 ||
    input.pointsPerHit > 500
  ) {
    throw new Error('Points per hit must be between 50 and 500.');
  }

  return {
    name,
    intervalMs: Math.round(input.intervalMs),
    durationSec: Math.round(input.durationSec),
    pointsPerHit: Math.round(input.pointsPerHit),
    notes: input.notes.trim(),
  };
};

const DrillsContext = createContext<DrillsContextValue | null>(null);

export function DrillsProvider({ children }: PropsWithChildren) {
  const [drills, setDrills] = useState<CustomDrill[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshDrills = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const stored = await AsyncStorage.getItem(drillsStorageKey);
      if (stored === null) {
        await AsyncStorage.setItem(
          drillsStorageKey,
          JSON.stringify(starterDrills),
        );
        setDrills(starterDrills);
        return;
      }

      const parsed: unknown = JSON.parse(stored);
      if (!Array.isArray(parsed) || !parsed.every(isCustomDrill)) {
        throw new Error('Saved custom drills have an invalid format.');
      }
      setDrills(parsed);
    } catch (err) {
      console.error('Failed to load custom drills.', err);
      setError('Could not load your custom drills. Try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadInitialDrills = async () => {
      try {
        const stored = await AsyncStorage.getItem(drillsStorageKey);
        if (!isMounted) {
          return;
        }
        if (stored === null) {
          await AsyncStorage.setItem(
            drillsStorageKey,
            JSON.stringify(starterDrills),
          );
          if (isMounted) {
            setDrills(starterDrills);
          }
          return;
        }

        const parsed: unknown = JSON.parse(stored);
        if (!Array.isArray(parsed) || !parsed.every(isCustomDrill)) {
          throw new Error('Saved custom drills have an invalid format.');
        }
        if (isMounted) {
          setDrills(parsed);
        }
      } catch (err) {
        console.error('Failed to load custom drills.', err);
        if (isMounted) {
          setError('Could not load your custom drills. Try again.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void loadInitialDrills();

    return () => {
      isMounted = false;
    };
  }, []);

  const createDrill = useCallback(
    async (input: DrillInput): Promise<CustomDrill> => {
      const validated = validateDrillInput(input);
      const now = new Date().toISOString();
      const nextDrill: CustomDrill = {
        ...validated,
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        createdAt: now,
        updatedAt: now,
      };

      const nextDrills = [nextDrill, ...drills];
      await AsyncStorage.setItem(drillsStorageKey, JSON.stringify(nextDrills));
      setDrills(nextDrills);
      setError(null);
      return nextDrill;
    },
    [drills],
  );

  const updateDrill = useCallback(
    async (id: string, input: DrillInput): Promise<CustomDrill> => {
      const validated = validateDrillInput(input);
      const existing = drills.find((item) => item.id === id);
      if (!existing) {
        throw new Error('Drill not found.');
      }

      const updated: CustomDrill = {
        ...existing,
        ...validated,
        updatedAt: new Date().toISOString(),
      };

      const nextDrills = drills.map((item) => (item.id === id ? updated : item));
      await AsyncStorage.setItem(drillsStorageKey, JSON.stringify(nextDrills));
      setDrills(nextDrills);
      setError(null);
      return updated;
    },
    [drills],
  );

  const deleteDrill = useCallback(
    async (id: string): Promise<void> => {
      const nextDrills = drills.filter((item) => item.id !== id);
      await AsyncStorage.setItem(drillsStorageKey, JSON.stringify(nextDrills));
      setDrills(nextDrills);
      setError(null);
    },
    [drills],
  );

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<DrillsContextValue>(
    () => ({
      drills,
      isLoading,
      error,
      refreshDrills,
      createDrill,
      updateDrill,
      deleteDrill,
      clearError,
    }),
    [
      drills,
      isLoading,
      error,
      refreshDrills,
      createDrill,
      updateDrill,
      deleteDrill,
      clearError,
    ],
  );

  return (
    <DrillsContext.Provider value={value}>{children}</DrillsContext.Provider>
  );
}

export function useDrills(): DrillsContextValue {
  const context = useContext(DrillsContext);
  if (!context) {
    throw new Error('useDrills must be used within DrillsProvider.');
  }
  return context;
}

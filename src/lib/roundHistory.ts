import AsyncStorage from '@react-native-async-storage/async-storage';

export type RoundDifficulty = 'Easy' | 'Core' | 'Fast';

export type RoundHistoryEntry = {
  id: string;
  playedAt: string;
  difficulty: RoundDifficulty;
  score: number;
  hits: number;
  misses: number;
  bestStreak: number;
};

const roundHistoryKey = 'pulsegrid.roundHistory';
const maxHistoryEntries = 50;

const isRoundHistoryEntry = (value: unknown): value is RoundHistoryEntry => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.playedAt === 'string' &&
    !Number.isNaN(Date.parse(entry.playedAt)) &&
    (entry.difficulty === 'Easy' ||
      entry.difficulty === 'Core' ||
      entry.difficulty === 'Fast') &&
    typeof entry.score === 'number' &&
    Number.isFinite(entry.score) &&
    typeof entry.hits === 'number' &&
    Number.isFinite(entry.hits) &&
    typeof entry.misses === 'number' &&
    Number.isFinite(entry.misses) &&
    typeof entry.bestStreak === 'number' &&
    Number.isFinite(entry.bestStreak)
  );
};

export async function loadRoundHistory(): Promise<RoundHistoryEntry[]> {
  const storedHistory = await AsyncStorage.getItem(roundHistoryKey);
  if (!storedHistory) {
    return [];
  }

  const parsedHistory: unknown = JSON.parse(storedHistory);
  if (
    !Array.isArray(parsedHistory) ||
    !parsedHistory.every(isRoundHistoryEntry)
  ) {
    throw new Error('Saved round history has an invalid format.');
  }

  return parsedHistory;
}

export async function saveRoundHistory(
  result: Omit<RoundHistoryEntry, 'id' | 'playedAt'>,
): Promise<void> {
  const existingHistory = await loadRoundHistory();
  const entry: RoundHistoryEntry = {
    ...result,
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    playedAt: new Date().toISOString(),
  };

  const nextHistory = [entry, ...existingHistory].slice(0, maxHistoryEntries);
  await AsyncStorage.setItem(roundHistoryKey, JSON.stringify(nextHistory));
}

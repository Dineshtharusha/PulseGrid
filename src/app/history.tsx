import { useCallback, useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  loadRoundHistory,
  type RoundHistoryEntry,
} from '../lib/roundHistory';

export default function HistoryScreen() {
  const [rounds, setRounds] = useState<RoundHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshHistory = useCallback(async (refreshing = false) => {
    if (refreshing) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setLoadError(null);
    try {
      setRounds(await loadRoundHistory());
    } catch (error) {
      console.error('Failed to load round history.', error);
      setLoadError('Could not load your play history. Try again.');
    } finally {
      if (refreshing) {
        setIsRefreshing(false);
      } else {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    loadRoundHistory()
      .then((loadedRounds) => {
        if (isMounted) {
          setRounds(loadedRounds);
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to load round history.', error);
        if (isMounted) {
          setLoadError('Could not load your play history. Try again.');
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const bestScore = rounds.reduce(
    (best, round) => Math.max(best, round.score),
    0,
  );
  const totalAttempts = rounds.reduce(
    (total, round) => total + round.hits + round.misses,
    0,
  );
  const totalHits = rounds.reduce((total, round) => total + round.hits, 0);
  const overallAccuracy = totalAttempts === 0
    ? 0
    : Math.round((totalHits / totalAttempts) * 100);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.content}>
        <View style={styles.header}>
          <Link href="/" asChild>
            <Pressable accessibilityRole="button" style={styles.backButton}>
              <Text style={styles.backButtonText}>‹</Text>
            </Pressable>
          </Link>
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>YOUR PROGRESS</Text>
            <Text style={styles.title}>Play history</Text>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.messageContainer}>
            <ActivityIndicator color="#61F5CD" />
            <Text style={styles.message}>Loading your rounds…</Text>
          </View>
        ) : loadError ? (
          <View style={styles.messageContainer}>
            <Text style={styles.message}>{loadError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void refreshHistory()}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={rounds}
            keyExtractor={(item) => item.id}
            contentContainerStyle={
              rounds.length === 0 ? styles.emptyList : styles.roundList
            }
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => void refreshHistory(true)}
                tintColor="#61F5CD"
                colors={['#61F5CD']}
              />
            }
            ListEmptyComponent={
              <View style={styles.messageContainer}>
                <Text style={styles.emptyTitle}>No rounds yet</Text>
                <Text style={styles.message}>
                  Finish a run and it will appear here.
                </Text>
              </View>
            }
            ListHeaderComponent={
              rounds.length === 0 ? undefined : (
                <View style={styles.summaryCard}>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryValue}>{rounds.length}</Text>
                    <Text style={styles.summaryLabel}>ROUNDS</Text>
                  </View>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryValue}>{bestScore}</Text>
                    <Text style={styles.summaryLabel}>BEST SCORE</Text>
                  </View>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryValue}>{overallAccuracy}%</Text>
                    <Text style={styles.summaryLabel}>ACCURACY</Text>
                  </View>
                </View>
              )
            }
            renderItem={({ item }) => {
              const attempts = item.hits + item.misses;
              const accuracy = attempts === 0
                ? 0
                : Math.round((item.hits / attempts) * 100);
              const playedAt = new Date(item.playedAt);
              const dateLabel = Number.isNaN(playedAt.getTime())
                ? 'Unknown date'
                : playedAt.toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  });

              return (
                <View style={styles.roundCard}>
                  <View style={styles.roundHeader}>
                    <Text style={styles.difficulty}>{item.difficulty}</Text>
                    <Text style={styles.date}>{dateLabel}</Text>
                  </View>
                  <Text style={styles.score}>{item.score}</Text>
                  <View style={styles.stats}>
                    <Text style={styles.stat}>{accuracy}% ACCURACY</Text>
                    <Text style={styles.stat}>{item.hits} HITS</Text>
                    <Text style={styles.stat}>{item.misses} MISSES</Text>
                    <Text style={styles.stat}>{item.bestStreak}X STREAK</Text>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#080F1A',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#263447',
    borderRadius: 20,
  },
  backButtonText: {
    marginTop: -4,
    color: '#D6E4E9',
    fontSize: 30,
  },
  heading: {
    flex: 1,
  },
  eyebrow: {
    color: '#78A19F',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    marginTop: 3,
    color: '#F4F7FA',
    fontSize: 25,
    fontWeight: '800',
  },
  roundList: {
    gap: 12,
    paddingBottom: 28,
  },
  summaryCard: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginBottom: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#1D2D40',
    borderRadius: 18,
    backgroundColor: '#0E1927',
  },
  summaryItem: {
    minWidth: 82,
    alignItems: 'center',
  },
  summaryValue: {
    color: '#61F5CD',
    fontSize: 20,
    fontWeight: '800',
  },
  summaryLabel: {
    marginTop: 4,
    color: '#73869A',
    fontSize: 8,
    fontWeight: '700',
  },
  summaryDivider: {
    width: 1,
    height: 34,
    backgroundColor: '#1D2D40',
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  roundCard: {
    padding: 18,
    borderWidth: 1,
    borderColor: '#1D2D40',
    borderRadius: 18,
    backgroundColor: '#0E1927',
  },
  roundHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  difficulty: {
    color: '#61F5CD',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  date: {
    color: '#8192A5',
    fontSize: 10,
  },
  score: {
    marginTop: 10,
    color: '#F4F7FA',
    fontSize: 32,
    fontWeight: '800',
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1D2D40',
  },
  stat: {
    color: '#96A6B8',
    fontSize: 9,
    fontWeight: '700',
  },
  messageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  message: {
    color: '#96A6B8',
    fontSize: 13,
    textAlign: 'center',
  },
  emptyTitle: {
    color: '#F4F7FA',
    fontSize: 19,
    fontWeight: '700',
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#14332F',
  },
  retryButtonText: {
    color: '#61F5CD',
    fontSize: 12,
    fontWeight: '700',
  },
});

import { useCallback, useState } from 'react';
import { Link, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  deleteRoundHistoryEntry,
  loadRoundHistory,
  updateRoundHistoryNote,
  type RoundHistoryEntry,
} from '../lib/roundHistory';

export default function HistoryScreen() {
  const [rounds, setRounds] = useState<RoundHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingRound, setEditingRound] = useState<RoundHistoryEntry | null>(
    null,
  );
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);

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

  useFocusEffect(useCallback(() => {
    let isMounted = true;

    setIsLoading(true);
    setLoadError(null);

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
  }, []));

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

  const openNoteModal = (round: RoundHistoryEntry) => {
    setEditingRound(round);
    setNoteInput(round.note ?? '');
  };

  const handleSaveNote = async () => {
    if (!editingRound) {
      return;
    }
    setSavingNote(true);
    try {
      const updated = await updateRoundHistoryNote(editingRound.id, noteInput);
      setRounds(updated);
      setEditingRound(null);
    } catch (error) {
      console.error('Failed to update round note.', error);
      setLoadError('Could not update that round note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteRound = (round: RoundHistoryEntry) => {
    const remove = async () => {
      try {
        const updated = await deleteRoundHistoryEntry(round.id);
        setRounds(updated);
      } catch (error) {
        console.error('Failed to delete round.', error);
        setLoadError('Could not delete that round.');
      }
    };

    if (Platform.OS === 'web') {
      void remove();
      return;
    }

    Alert.alert('Delete round', 'Remove this round from your play history?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove() },
    ]);
  };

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
                    <Text style={styles.difficulty}>
                      {item.drillName ?? item.difficulty}
                    </Text>
                    <Text style={styles.date}>{dateLabel}</Text>
                  </View>
                  <Text style={styles.score}>{item.score}</Text>
                  {item.note ? (
                    <Text style={styles.roundNote}>{item.note}</Text>
                  ) : null}
                  <View style={styles.stats}>
                    <Text style={styles.stat}>{accuracy}% ACCURACY</Text>
                    <Text style={styles.stat}>{item.hits} HITS</Text>
                    <Text style={styles.stat}>{item.misses} MISSES</Text>
                    <Text style={styles.stat}>{item.bestStreak}X STREAK</Text>
                  </View>
                  <View style={styles.roundActions}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => openNoteModal(item)}
                      style={styles.roundActionButton}
                    >
                      <Text style={styles.roundActionText}>
                        {item.note ? 'Edit note' : 'Add note'}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => handleDeleteRound(item)}
                      style={[
                        styles.roundActionButton,
                        styles.roundDeleteButton,
                      ]}
                    >
                      <Text style={styles.roundDeleteText}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>

      <Modal
        visible={editingRound !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingRound(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.eyebrow}>ROUND NOTE</Text>
            <Text style={styles.modalTitle}>Update session note</Text>
            <TextInput
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="e.g. Warm-up run, focused on streaks"
              placeholderTextColor="#73869A"
              multiline
              style={styles.noteInput}
            />
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setEditingRound(null)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={savingNote}
                onPress={() => void handleSaveNote()}
                style={styles.saveButton}
              >
                <Text style={styles.saveButtonText}>
                  {savingNote ? 'Saving…' : 'Save note'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  roundNote: {
    marginTop: 6,
    color: '#96A6B8',
    fontSize: 12,
    lineHeight: 18,
  },
  roundActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 12,
  },
  roundActionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#263447',
    borderRadius: 10,
  },
  roundActionText: {
    color: '#D6E4E9',
    fontSize: 11,
    fontWeight: '700',
  },
  roundDeleteButton: {
    borderColor: '#4A2429',
    backgroundColor: '#241216',
  },
  roundDeleteText: {
    color: '#FF9A9A',
    fontSize: 11,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 8, 15, 0.78)',
  },
  modalCard: {
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#1D2D40',
    backgroundColor: '#0E1927',
  },
  modalTitle: {
    marginTop: 4,
    marginBottom: 14,
    color: '#F4F7FA',
    fontSize: 20,
    fontWeight: '800',
  },
  noteInput: {
    minHeight: 88,
    marginBottom: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#263447',
    borderRadius: 12,
    backgroundColor: '#080F1A',
    color: '#F4F7FA',
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#263447',
    borderRadius: 12,
  },
  cancelButtonText: {
    color: '#D6E4E9',
    fontSize: 13,
    fontWeight: '700',
  },
  saveButton: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#61F5CD',
  },
  saveButtonText: {
    color: '#080F1A',
    fontSize: 13,
    fontWeight: '800',
  },
});

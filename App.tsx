import { StatusBar } from 'expo-status-bar';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  ImageBackground,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { saveRoundHistory, type RoundDifficulty } from './src/lib/roundHistory';
import { useAuth } from './src/lib/auth';
import { useDrills, type CustomDrill } from './src/lib/drills';

const difficulties = [
  { id: 'Easy', detail: 'Find your flow' },
  { id: 'Core', detail: 'The sweet spot' },
  { id: 'Fast', detail: 'No room to blink' },
] as const;

type Difficulty = RoundDifficulty;

type Phase = 'setup' | 'playing' | 'result';

type CareerStats = {
  runs: number;
  bestScore: number;
  bestStreak: number;
  totalHits: number;
  totalMisses: number;
};

const roundDuration = 30;
const careerStatsKey = 'pulsegrid.careerStats';
const emptyCareerStats: CareerStats = {
  runs: 0,
  bestScore: 0,
  bestStreak: 0,
  totalHits: 0,
  totalMisses: 0,
};
const targetIntervals: Record<Difficulty, number> = {
  Easy: 1100,
  Core: 850,
  Fast: 650,
};
const targetPoints: Record<Difficulty, number> = {
  Easy: 100,
  Core: 150,
  Fast: 200,
};

const gameBackground = require('./assets/game-bg.jpg');

const getNextTarget = (current: number | null) => {
  let next = Math.floor(Math.random() * 9);
  while (next === current) {
    next = Math.floor(Math.random() * 9);
  }
  return next;
};

export default function App() {
  const { user, isLoading: isAuthLoading, signOut } = useAuth();
  const { drills } = useDrills();
  const { drillId } = useLocalSearchParams<{ drillId?: string }>();
  const [difficulty, setDifficulty] = useState<Difficulty>('Core');
  const [activeDrill, setActiveDrill] = useState<CustomDrill | null>(null);
  const [phase, setPhase] = useState<Phase>('setup');
  const [timeLeft, setTimeLeft] = useState(roundDuration);
  const [activeTarget, setActiveTarget] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [careerStats, setCareerStats] = useState<CareerStats>(emptyCareerStats);
  const [isResultSaved, setIsResultSaved] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const streakRef = useRef(0);
  const bestStreakRef = useRef(0);
  const scoreRef = useRef(0);
  const launchedDrillIdRef = useRef<string | null>(null);

  useEffect(() => {
    const loadCareerStats = async () => {
      try {
        const storedStats = await AsyncStorage.getItem(careerStatsKey);
        if (storedStats) {
          const parsedStats: unknown = JSON.parse(storedStats);
          if (
            parsedStats &&
            typeof parsedStats === 'object' &&
            ['runs', 'bestScore', 'bestStreak', 'totalHits', 'totalMisses']
              .every((key) => {
                const value = (parsedStats as Record<string, unknown>)[key];
                return typeof value === 'number' &&
                  Number.isFinite(value) &&
                  value >= 0;
              })
          ) {
            setCareerStats(parsedStats as CareerStats);
          } else {
            setCareerStats(emptyCareerStats);
          }
        }
      } catch {
        setCareerStats(emptyCareerStats);
      }
    };

    loadCareerStats();
  }, []);

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace('/auth');
    }
  }, [isAuthLoading, user]);

  const persistResult = useCallback(async () => {
    if (isResultSaved) {
      return;
    }

    const newBest = score > careerStats.bestScore;
    const nextStats: CareerStats = {
      runs: careerStats.runs + 1,
      bestScore: Math.max(careerStats.bestScore, score),
      bestStreak: Math.max(careerStats.bestStreak, bestStreak),
      totalHits: careerStats.totalHits + hits,
      totalMisses: careerStats.totalMisses + misses,
    };

    try {
      await Promise.all([
        AsyncStorage.setItem(careerStatsKey, JSON.stringify(nextStats)),
        saveRoundHistory({
          difficulty,
          drillName: activeDrill?.name,
          score,
          hits,
          misses,
          bestStreak,
        }),
      ]);
      setIsResultSaved(true);
      setIsNewBest(newBest);
      setCareerStats(nextStats);
      setSaveError(null);
    } catch (error) {
      console.error('Failed to save the completed round.', error);
      setSaveError('This round could not be saved to your history.');
    }
  }, [
    isResultSaved,
    careerStats,
    difficulty,
    activeDrill,
    score,
    hits,
    misses,
    bestStreak,
  ]);

  useEffect(() => {
    if (phase !== 'result' || isResultSaved) {
      return;
    }
    void persistResult();
  }, [phase, isResultSaved, persistResult]);

  useEffect(() => {
    if (phase !== 'playing') {
      return;
    }

    const countdown = setInterval(() => {
      setTimeLeft((current) => {
        if (current <= 1) {
          setActiveTarget(null);
          setPhase('result');
          return 0;
        }
        return current - 1;
      });
    }, 1000);

    return () => clearInterval(countdown);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing' || activeTarget === null) {
      return;
    }

    const intervalMs = activeDrill
      ? activeDrill.intervalMs
      : targetIntervals[difficulty];
    const targetTimer = setTimeout(() => {
      setActiveTarget((current) => getNextTarget(current));
    }, intervalMs);

    return () => clearTimeout(targetTimer);
  }, [activeDrill, activeTarget, difficulty, phase]);

  const startRound = useCallback((drill: CustomDrill | null) => {
    setActiveDrill(drill);
    setTimeLeft(drill ? drill.durationSec : roundDuration);
    streakRef.current = 0;
    bestStreakRef.current = 0;
    scoreRef.current = 0;
    setScore(0);
    setHits(0);
    setMisses(0);
    setStreak(0);
    setBestStreak(0);
    setIsResultSaved(false);
    setIsNewBest(false);
    setSaveError(null);
    setActiveTarget(getNextTarget(null));
    setPhase('playing');
  }, []);

  useEffect(() => {
    if (!drillId || isAuthLoading || !user) {
      return;
    }
    if (launchedDrillIdRef.current === drillId) {
      return;
    }
    const matched = drills.find((item) => item.id === drillId);
    if (matched) {
      launchedDrillIdRef.current = drillId;
      startRound(matched);
    }
  }, [drillId, drills, isAuthLoading, startRound, user]);

  const handleStart = () => {
    launchedDrillIdRef.current = null;
    startRound(null);
  };

  const handleExit = () => {
    setActiveTarget(null);
    setActiveDrill(null);
    setPhase('setup');
  };

  const handleExitApp = () => {
    if (Platform.OS === 'android') {
      Alert.alert('Exit PulseGrid', 'Do you want to close the game?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Exit',
          style: 'destructive',
          onPress: () => BackHandler.exitApp(),
        },
      ]);
      return;
    }

    Alert.alert(
      'Exit PulseGrid',
      'Use your device home gesture or close this window to exit PulseGrid.',
    );
  };

  const handleGridPress = (index: number) => {
    if (phase !== 'playing') {
      return;
    }

    if (index === activeTarget) {
      const nextStreak = streakRef.current + 1;
      const basePoints = activeDrill
        ? activeDrill.pointsPerHit
        : targetPoints[difficulty];
      const nextScore = scoreRef.current +
        basePoints +
        streakRef.current * 10;
      streakRef.current = nextStreak;
      bestStreakRef.current = Math.max(bestStreakRef.current, nextStreak);
      scoreRef.current = nextScore;
      setHits((current) => current + 1);
      setStreak(nextStreak);
      setBestStreak(bestStreakRef.current);
      setScore(nextScore);
      setActiveTarget((current) => getNextTarget(current));
    } else {
      setMisses((current) => current + 1);
      streakRef.current = 0;
      setStreak(0);
    }
  };

  if (isAuthLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.authLoading}>
          <ActivityIndicator color="#61F5CD" />
          <Text style={styles.authLoadingText}>Loading player…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.authLoading}>
          <ActivityIndicator color="#61F5CD" />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'playing') {
    return (
      <ImageBackground
        source={gameBackground}
        resizeMode="cover"
        style={styles.backgroundImage}
      >
        <SafeAreaView style={styles.safeAreaOverlay}>
          <StatusBar style="light" />
          <View style={styles.arenaContent}>
          <View style={styles.arenaHeader}>
            <Pressable
              accessibilityRole="button"
              onPress={handleExit}
              style={styles.exitButton}
            >
              <Text style={styles.exitButtonText}>×</Text>
            </Pressable>
            <Text style={styles.arenaMode}>
              {activeDrill
                ? activeDrill.name.toUpperCase()
                : `${difficulty.toUpperCase()} MODE`}
            </Text>
            <View style={styles.timerBadge}>
              <Text style={styles.timerText}>{timeLeft}s</Text>
            </View>
          </View>

          <View style={styles.arenaScoreRow}>
            <View>
              <Text style={styles.scoreLabel}>SCORE</Text>
              <Text style={styles.scoreValue}>{score}</Text>
            </View>
            <View style={styles.streakBadge}>
              <Text style={styles.streakValue}>{streak}X</Text>
              <Text style={styles.streakLabel}>STREAK</Text>
            </View>
          </View>

          <View style={styles.arenaGrid}>
            {Array.from({ length: 9 }, (_, index) => (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityLabel={`Grid cell ${index + 1}`}
                onPress={() => handleGridPress(index)}
                style={[
                  styles.arenaGridCell,
                  activeTarget === index && styles.arenaGridCellActive,
                ]}
              />
            ))}
          </View>

          <Text style={styles.arenaInstruction}>TAP THE ACTIVE PULSE</Text>
          </View>
        </SafeAreaView>
      </ImageBackground>
    );
  }

  if (phase === 'result') {
    const accuracy = hits + misses === 0
      ? 0
      : Math.round((hits / (hits + misses)) * 100);

    return (
      <ImageBackground
        source={gameBackground}
        resizeMode="cover"
        style={styles.backgroundImage}
      >
        <SafeAreaView style={styles.safeAreaOverlay}>
          <StatusBar style="light" />
          <View style={styles.resultContent}>
          <View style={styles.resultEyebrow}>
            <View style={styles.eyebrowDot} />
            <Text style={styles.eyebrowText}>ROUND COMPLETE</Text>
          </View>
          <Text style={styles.resultTitle}>Nice rhythm.</Text>
          {isNewBest && (
            <Text style={styles.newBestLabel}>NEW PERSONAL BEST</Text>
          )}
          {saveError && <Text style={styles.saveError}>{saveError}</Text>}
          {saveError && (
            <Pressable
              accessibilityRole="button"
              onPress={() => void persistResult()}
              style={styles.saveRetryButton}
            >
              <Text style={styles.saveRetryButtonText}>Retry save</Text>
            </Pressable>
          )}

          <View style={styles.resultCard}>
            <Text style={styles.resultScoreLabel}>FINAL SCORE</Text>
            <Text style={styles.resultScore}>{score}</Text>
            <View style={styles.resultStats}>
              <View style={styles.resultStat}>
                <Text style={styles.resultStatValue}>{hits}</Text>
                <Text style={styles.resultStatLabel}>HITS</Text>
              </View>
              <View style={styles.resultDivider} />
              <View style={styles.resultStat}>
                <Text style={styles.resultStatValue}>{accuracy}%</Text>
                <Text style={styles.resultStatLabel}>ACCURACY</Text>
              </View>
              <View style={styles.resultDivider} />
              <View style={styles.resultStat}>
                <Text style={styles.resultStatValue}>{misses}</Text>
                <Text style={styles.resultStatLabel}>MISSES</Text>
              </View>
              <View style={styles.resultDivider} />
              <View style={styles.resultStat}>
                <Text style={styles.resultStatValue}>{bestStreak}X</Text>
                <Text style={styles.resultStatLabel}>STREAK</Text>
              </View>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => startRound(activeDrill)}
            style={({ pressed }) => [
              styles.startButton,
              pressed && styles.startButtonPressed,
            ]}
          >
            <Text style={styles.startButtonText}>Run it again</Text>
            <Text style={styles.startButtonArrow}>→</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setActiveDrill(null);
              setPhase('setup');
            }}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>Change difficulty</Text>
          </Pressable>
          </View>
        </SafeAreaView>
      </ImageBackground>
    );
  }

  const gridHighlights = new Set([1, 3, 4, 8]);

  return (
    <ImageBackground
      source={gameBackground}
      resizeMode="cover"
      style={styles.backgroundImage}
    >
      <SafeAreaView style={styles.safeAreaOverlay}>
        <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <View style={[styles.markCell, styles.markCellDim]} />
              <View style={[styles.markCell, styles.markCellBright]} />
              <View style={[styles.markCell, styles.markCellBright]} />
              <View style={[styles.markCell, styles.markCellDim]} />
            </View>
            <Text style={styles.brandName}>
              PULSE<Text style={styles.brandAccent}>GRID</Text>
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sign out ${user.name}`}
            onPress={async () => {
              await signOut();
              router.replace('/auth');
            }}
            style={styles.profileBadge}
          >
            <Text style={styles.profileInitial}>
              {user.name.trim().charAt(0).toUpperCase() || 'P'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.eyebrow}>
          <View style={styles.eyebrowDot} />
          <Text style={styles.eyebrowText}>REFLEX ARCADE</Text>
        </View>
        <Text style={styles.title}>
          Find your{'\n'}<Text style={styles.titleAccent}>rhythm.</Text>
        </Text>
        <Text style={styles.subtitle}>
          A sharper mind is one tap away. Read the grid, trust your reflexes.
        </Text>

        <View style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <View>
              <Text style={styles.cardEyebrow}>YOUR NEXT CHALLENGE</Text>
              <Text style={styles.previewTitle}>Quick pulse</Text>
            </View>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>READY</Text>
            </View>
          </View>

          <View style={styles.grid}>
            {Array.from({ length: 9 }, (_, index) => (
              <View
                key={index}
                style={[
                  styles.gridCell,
                  gridHighlights.has(index) && styles.gridCellActive,
                  index === 4 && styles.gridCellCenter,
                ]}
              />
            ))}
          </View>

          <View style={styles.previewFooter}>
            <Text style={styles.previewHint}>30 SEC ROUNDS</Text>
            <View style={styles.footerSeparator} />
            <Text style={styles.previewHint}>MEMORY + REFLEX</Text>
          </View>
        </View>

        <View style={styles.careerCard}>
          <View>
            <Text style={styles.careerLabel}>PERSONAL BEST</Text>
            <Text style={styles.careerBest}>{careerStats.bestScore}</Text>
          </View>
          <View style={styles.careerDivider} />
          <View style={styles.careerStat}>
            <Text style={styles.careerValue}>{careerStats.runs}</Text>
            <Text style={styles.careerLabel}>RUNS</Text>
          </View>
          <View style={styles.careerStat}>
            <Text style={styles.careerValue}>{careerStats.bestStreak}X</Text>
            <Text style={styles.careerLabel}>STREAK</Text>
          </View>
        </View>

        <Link href="/history" asChild>
          <Pressable
            accessibilityRole="button"
            style={styles.historyLink}
          >
            <Text style={styles.historyLinkText}>VIEW PLAY HISTORY</Text>
            <Text style={styles.historyLinkArrow}>→</Text>
          </Pressable>
        </Link>

        <Link href="/drills" asChild>
          <Pressable
            accessibilityRole="button"
            style={styles.historyLink}
          >
            <Text style={styles.historyLinkText}>
              CUSTOM DRILLS ({drills.length})
            </Text>
            <Text style={styles.historyLinkArrow}>→</Text>
          </Pressable>
        </Link>

        <View style={styles.modeHeading}>
          <View>
            <Text style={styles.sectionTitle}>Set your pace</Text>
            <Text style={styles.sectionSubtitle}>Choose a difficulty</Text>
          </View>
          <Text style={styles.stepLabel}>01 / 03</Text>
        </View>

        <View style={styles.difficultyList}>
          {difficulties.map((option) => {
            const selected = difficulty === option.id;

            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setDifficulty(option.id)}
                style={[
                  styles.difficultyOption,
                  selected && styles.difficultyOptionSelected,
                ]}
              >
                <View style={styles.radioOuter}>
                  {selected && <View style={styles.radioInner} />}
                </View>
                <View style={styles.difficultyCopy}>
                  <Text
                    style={[
                      styles.difficultyName,
                      selected && styles.difficultyNameSelected,
                    ]}
                  >
                    {option.id}
                  </Text>
                  <Text style={styles.difficultyDetail}>{option.detail}</Text>
                </View>
                {option.id === 'Core' && (
                  <Text style={styles.recommended}>POPULAR</Text>
                )}
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={handleStart}
          style={({ pressed }) => [
            styles.startButton,
            pressed && styles.startButtonPressed,
          ]}
        >
          <Text style={styles.startButtonText}>Start {difficulty} run</Text>
          <Text style={styles.startButtonArrow}>→</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={handleExitApp}
          style={styles.exitGameButton}
        >
          <Text style={styles.exitGameButtonText}>Exit game</Text>
        </Pressable>

        <Text style={styles.comingSoon}>
          30 SECOND RUN · SCORE CHAINED HITS · BEAT THE GRID
        </Text>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    backgroundColor: '#080F1A',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#080F1A',
  },
  safeAreaOverlay: {
    flex: 1,
    backgroundColor: 'rgba(8, 15, 26, 0.72)',
  },
  exitGameButton: {
    height: 48,
    marginTop: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#4A2429',
    borderRadius: 14,
    backgroundColor: 'rgba(36, 18, 22, 0.85)',
  },
  exitGameButtonText: {
    color: '#FF9A9A',
    fontSize: 13,
    fontWeight: '700',
  },
  authLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  authLoadingText: {
    color: '#96A6B8',
    fontSize: 13,
  },
  arenaContent: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
  },
  arenaHeader: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  exitButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#263447',
  },
  exitButtonText: {
    color: '#9FB0C0',
    fontSize: 24,
    lineHeight: 25,
  },
  arenaMode: {
    color: '#8192A5',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  timerBadge: {
    minWidth: 52,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#14332F',
  },
  timerText: {
    color: '#61F5CD',
    fontSize: 14,
    fontWeight: '800',
  },
  arenaScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 34,
  },
  scoreLabel: {
    color: '#73869A',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  scoreValue: {
    marginTop: 3,
    color: '#F4F7FA',
    fontSize: 36,
    fontWeight: '800',
  },
  streakBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: '#287E72',
    backgroundColor: '#102822',
  },
  streakValue: {
    color: '#61F5CD',
    fontSize: 16,
    fontWeight: '800',
  },
  streakLabel: {
    marginTop: 2,
    color: '#78A19F',
    fontSize: 7,
    fontWeight: '700',
  },
  arenaGrid: {
    width: 280,
    height: 280,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'center',
    justifyContent: 'space-between',
    alignContent: 'space-between',
    marginTop: 46,
  },
  arenaGridCell: {
    width: 82,
    height: 82,
    borderWidth: 1,
    borderColor: '#1E3042',
    borderRadius: 20,
    backgroundColor: '#142132',
  },
  arenaGridCellActive: {
    borderColor: '#61F5CD',
    backgroundColor: '#61F5CD',
    shadowColor: '#61F5CD',
    shadowOpacity: 0.8,
    shadowRadius: 16,
    elevation: 8,
  },
  arenaInstruction: {
    marginTop: 30,
    color: '#73869A',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.8,
    textAlign: 'center',
  },
  resultContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  resultEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  resultTitle: {
    marginTop: 10,
    color: '#F4F7FA',
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: -1.5,
    textAlign: 'center',
  },
  newBestLabel: {
    marginTop: 8,
    color: '#61F5CD',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  saveError: {
    marginTop: 10,
    color: '#FF9A9A',
    fontSize: 12,
    textAlign: 'center',
  },
  saveRetryButton: {
    alignSelf: 'center',
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#287E72',
  },
  saveRetryButtonText: {
    color: '#61F5CD',
    fontSize: 11,
    fontWeight: '700',
  },
  resultCard: {
    marginTop: 28,
    paddingTop: 24,
    paddingHorizontal: 18,
    paddingBottom: 18,
    borderWidth: 1,
    borderColor: '#1D2D40',
    borderRadius: 20,
    backgroundColor: '#0E1927',
  },
  resultScoreLabel: {
    color: '#73869A',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  resultScore: {
    marginTop: 4,
    color: '#61F5CD',
    fontSize: 48,
    fontWeight: '800',
    textAlign: 'center',
  },
  resultStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#1D2D40',
  },
  resultStat: {
    minWidth: 72,
    alignItems: 'center',
  },
  resultStatValue: {
    color: '#F0F5F7',
    fontSize: 18,
    fontWeight: '800',
  },
  resultStatLabel: {
    marginTop: 4,
    color: '#73869A',
    fontSize: 8,
    fontWeight: '700',
  },
  resultDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#1D2D40',
  },
  secondaryButton: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  secondaryButtonText: {
    color: '#96A6B8',
    fontSize: 12,
    fontWeight: '700',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 42,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 28,
    height: 28,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
  },
  markCell: {
    width: 11,
    height: 11,
    borderRadius: 3,
  },
  markCellDim: {
    backgroundColor: '#285B5A',
  },
  markCellBright: {
    backgroundColor: '#61F5CD',
  },
  brandName: {
    color: '#F3F7FA',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  brandAccent: {
    color: '#61F5CD',
  },
  profileBadge: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#263447',
    backgroundColor: '#111C2B',
  },
  profileInitial: {
    color: '#D6E4E9',
    fontSize: 14,
    fontWeight: '700',
  },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  eyebrowDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#61F5CD',
  },
  eyebrowText: {
    color: '#78A19F',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },
  title: {
    color: '#F4F7FA',
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -2,
    lineHeight: 51,
  },
  titleAccent: {
    color: '#61F5CD',
  },
  subtitle: {
    maxWidth: 310,
    marginTop: 12,
    color: '#96A6B8',
    fontSize: 14,
    lineHeight: 21,
  },
  previewCard: {
    marginTop: 28,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1D2D40',
    borderRadius: 20,
    backgroundColor: '#0E1927',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardEyebrow: {
    color: '#73869A',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  previewTitle: {
    marginTop: 5,
    color: '#F0F5F7',
    fontSize: 19,
    fontWeight: '700',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#14332F',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#61F5CD',
  },
  liveText: {
    color: '#61F5CD',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  grid: {
    width: 150,
    height: 150,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignContent: 'center',
    gap: 7,
    marginVertical: 18,
  },
  gridCell: {
    width: 44,
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#1E3042',
    backgroundColor: '#142132',
  },
  gridCellActive: {
    borderColor: '#287E72',
    backgroundColor: '#1B524C',
  },
  gridCellCenter: {
    borderColor: '#61F5CD',
    backgroundColor: '#61F5CD',
    shadowColor: '#61F5CD',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 5,
  },
  previewFooter: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 11,
  },
  careerCard: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#1D2D40',
    borderRadius: 16,
    backgroundColor: '#0D1724',
  },
  historyLink: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  historyLinkText: {
    color: '#61F5CD',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  historyLinkArrow: {
    color: '#61F5CD',
    fontSize: 14,
    fontWeight: '700',
  },
  careerDivider: {
    width: 1,
    height: 38,
    marginHorizontal: 16,
    backgroundColor: '#1D2D40',
  },
  careerStat: {
    flex: 1,
  },
  careerLabel: {
    color: '#73869A',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1,
  },
  careerBest: {
    marginTop: 3,
    color: '#61F5CD',
    fontSize: 22,
    fontWeight: '800',
  },
  careerValue: {
    color: '#F0F5F7',
    fontSize: 16,
    fontWeight: '800',
  },
  previewHint: {
    color: '#8192A5',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  footerSeparator: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#61F5CD',
  },
  modeHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 28,
    marginBottom: 13,
  },
  sectionTitle: {
    color: '#F0F5F7',
    fontSize: 18,
    fontWeight: '700',
  },
  sectionSubtitle: {
    marginTop: 3,
    color: '#8192A5',
    fontSize: 12,
  },
  stepLabel: {
    color: '#65788D',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  difficultyList: {
    gap: 9,
  },
  difficultyOption: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#1D2B3D',
    borderRadius: 14,
    backgroundColor: '#0D1724',
  },
  difficultyOptionSelected: {
    borderColor: '#3AAE95',
    backgroundColor: '#102822',
  },
  radioOuter: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#526579',
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#61F5CD',
  },
  difficultyCopy: {
    flex: 1,
    marginLeft: 12,
  },
  difficultyName: {
    color: '#D7E0E7',
    fontSize: 13,
    fontWeight: '700',
  },
  difficultyNameSelected: {
    color: '#61F5CD',
  },
  difficultyDetail: {
    marginTop: 3,
    color: '#8291A3',
    fontSize: 11,
  },
  recommended: {
    color: '#61F5CD',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
  },
  startButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 20,
    borderRadius: 15,
    backgroundColor: '#61F5CD',
  },
  startButtonPressed: {
    opacity: 0.8,
  },
  startButtonText: {
    color: '#071611',
    fontSize: 14,
    fontWeight: '800',
  },
  startButtonArrow: {
    color: '#071611',
    fontSize: 18,
    fontWeight: '700',
  },
  comingSoon: {
    marginTop: 14,
    color: '#65778B',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1,
    textAlign: 'center',
  },
});

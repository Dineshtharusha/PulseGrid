import { useState } from 'react';
import { Link, router } from 'expo-router';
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
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDrills, type CustomDrill } from '../lib/drills';

export default function DrillsScreen() {
  const {
    drills,
    isLoading,
    error,
    refreshDrills,
    createDrill,
    updateDrill,
    deleteDrill,
  } = useDrills();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingDrill, setEditingDrill] = useState<CustomDrill | null>(null);
  const [name, setName] = useState('');
  const [intervalMs, setIntervalMs] = useState('850');
  const [durationSec, setDurationSec] = useState('30');
  const [pointsPerHit, setPointsPerHit] = useState('150');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const openCreateModal = () => {
    setEditingDrill(null);
    setName('');
    setIntervalMs('850');
    setDurationSec('30');
    setPointsPerHit('150');
    setNotes('');
    setFormError(null);
    setModalVisible(true);
  };

  const openEditModal = (drill: CustomDrill) => {
    setEditingDrill(drill);
    setName(drill.name);
    setIntervalMs(String(drill.intervalMs));
    setDurationSec(String(drill.durationSec));
    setPointsPerHit(String(drill.pointsPerHit));
    setNotes(drill.notes);
    setFormError(null);
    setModalVisible(true);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshDrills();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSave = async () => {
    setSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        name,
        intervalMs: Number(intervalMs),
        durationSec: Number(durationSec),
        pointsPerHit: Number(pointsPerHit),
        notes,
      };
      if (editingDrill) {
        await updateDrill(editingDrill.id, payload);
      } else {
        await createDrill(payload);
      }
      setModalVisible(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not save drill.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (drill: CustomDrill) => {
    if (Platform.OS === 'web') {
      void deleteDrill(drill.id);
      return;
    }

    Alert.alert(
      'Delete drill',
      `Remove "${drill.name}" from your custom drills?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteDrill(drill.id);
          },
        },
      ],
    );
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
            <Text style={styles.eyebrow}>TRAINING LAB</Text>
            <Text style={styles.title}>Custom drills</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={openCreateModal}
            style={styles.newButton}
          >
            <Text style={styles.newButtonText}>+ New</Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.messageContainer}>
            <ActivityIndicator color="#61F5CD" />
            <Text style={styles.message}>Loading custom drills…</Text>
          </View>
        ) : error ? (
          <View style={styles.messageContainer}>
            <Text style={styles.message}>{error}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void refreshDrills()}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={drills}
            keyExtractor={(item) => item.id}
            contentContainerStyle={
              drills.length === 0 ? styles.emptyList : styles.list
            }
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => void handleRefresh()}
                tintColor="#61F5CD"
                colors={['#61F5CD']}
              />
            }
            ListEmptyComponent={
              <View style={styles.messageContainer}>
                <Text style={styles.emptyTitle}>No custom drills yet</Text>
                <Text style={styles.message}>
                  Create a drill with your own target pace, round duration, and
                  points.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={openCreateModal}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>Create first drill</Text>
                </Pressable>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.replace({
                        pathname: '/',
                        params: { drillId: item.id },
                      })
                    }
                    style={styles.playPill}
                  >
                    <Text style={styles.playPillText}>PLAY →</Text>
                  </Pressable>
                </View>

                {item.notes ? (
                  <Text style={styles.cardNotes}>{item.notes}</Text>
                ) : null}

                <View style={styles.stats}>
                  <Text style={styles.stat}>{item.intervalMs} MS PACE</Text>
                  <Text style={styles.stat}>{item.durationSec}S ROUND</Text>
                  <Text style={styles.stat}>{item.pointsPerHit} PTS/HIT</Text>
                </View>

                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openEditModal(item)}
                    style={styles.actionButton}
                  >
                    <Text style={styles.actionButtonText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleDelete(item)}
                    style={[styles.actionButton, styles.deleteButton]}
                  >
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            )}
          />
        )}
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalEyebrow}>
                {editingDrill ? 'UPDATE DRILL' : 'CREATE DRILL'}
              </Text>
              <Text style={styles.modalTitle}>
                {editingDrill ? 'Edit custom drill' : 'New custom drill'}
              </Text>

              <Text style={styles.inputLabel}>DRILL NAME</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Speed Burst"
                placeholderTextColor="#73869A"
                style={styles.input}
              />

              <View style={styles.row}>
                <View style={styles.halfField}>
                  <Text style={styles.inputLabel}>PACE (MS)</Text>
                  <TextInput
                    value={intervalMs}
                    onChangeText={setIntervalMs}
                    placeholder="850"
                    placeholderTextColor="#73869A"
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.halfField}>
                  <Text style={styles.inputLabel}>DURATION (SEC)</Text>
                  <TextInput
                    value={durationSec}
                    onChangeText={setDurationSec}
                    placeholder="30"
                    placeholderTextColor="#73869A"
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>POINTS PER HIT</Text>
              <TextInput
                value={pointsPerHit}
                onChangeText={setPointsPerHit}
                placeholder="150"
                placeholderTextColor="#73869A"
                keyboardType="number-pad"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>NOTES (OPTIONAL)</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Focus on accuracy without breaking streak"
                placeholderTextColor="#73869A"
                multiline
                style={[styles.input, styles.notesInput]}
              />

              {formError && <Text style={styles.errorText}>{formError}</Text>}

              <View style={styles.modalActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setModalVisible(false)}
                  style={styles.cancelButton}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={submitting}
                  onPress={() => void handleSave()}
                  style={[
                    styles.saveButton,
                    submitting && styles.buttonDisabled,
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator color="#080F1A" />
                  ) : (
                    <Text style={styles.saveButtonText}>
                      {editingDrill ? 'Save changes' : 'Create drill'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#080F1A' },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 20 },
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
  backButtonText: { marginTop: -4, color: '#D6E4E9', fontSize: 30 },
  heading: { flex: 1 },
  eyebrow: {
    color: '#78A19F',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: { marginTop: 3, color: '#F4F7FA', fontSize: 25, fontWeight: '800' },
  newButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#61F5CD',
  },
  newButtonText: { color: '#080F1A', fontSize: 12, fontWeight: '800' },
  list: { gap: 12, paddingBottom: 28 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  card: {
    padding: 18,
    borderWidth: 1,
    borderColor: '#1D2D40',
    borderRadius: 18,
    backgroundColor: '#0E1927',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitle: { flex: 1, color: '#F4F7FA', fontSize: 18, fontWeight: '800' },
  playPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#14332F',
  },
  playPillText: {
    color: '#61F5CD',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  cardNotes: {
    marginTop: 8,
    color: '#96A6B8',
    fontSize: 12,
    lineHeight: 18,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1D2D40',
  },
  stat: { color: '#78A19F', fontSize: 9, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 12,
  },
  actionButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#263447',
    borderRadius: 10,
  },
  actionButtonText: { color: '#D6E4E9', fontSize: 11, fontWeight: '700' },
  deleteButton: { borderColor: '#4A2429', backgroundColor: '#241216' },
  deleteButtonText: { color: '#FF9A9A', fontSize: 11, fontWeight: '700' },
  messageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyTitle: { color: '#F4F7FA', fontSize: 19, fontWeight: '700' },
  message: {
    color: '#96A6B8',
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#14332F',
  },
  retryButtonText: { color: '#61F5CD', fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 8, 15, 0.78)',
  },
  modalCard: {
    maxHeight: '88%',
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#1D2D40',
    backgroundColor: '#0E1927',
  },
  modalEyebrow: {
    color: '#78A19F',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  modalTitle: {
    marginTop: 4,
    marginBottom: 16,
    color: '#F4F7FA',
    fontSize: 22,
    fontWeight: '800',
  },
  inputLabel: {
    marginBottom: 6,
    color: '#8192A5',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  input: {
    minHeight: 46,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#263447',
    borderRadius: 12,
    backgroundColor: '#080F1A',
    color: '#F4F7FA',
  },
  notesInput: { minHeight: 76, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 12 },
  halfField: { flex: 1 },
  errorText: { marginBottom: 12, color: '#FF9A9A', fontSize: 12 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  cancelButton: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#263447',
    borderRadius: 12,
  },
  cancelButtonText: { color: '#D6E4E9', fontSize: 13, fontWeight: '700' },
  saveButton: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#61F5CD',
  },
  saveButtonText: { color: '#080F1A', fontSize: 13, fontWeight: '800' },
  buttonDisabled: { opacity: 0.7 },
});

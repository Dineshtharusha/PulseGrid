import { useState } from 'react';
import { Link, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';

export default function AuthScreen() {
  const { user, signIn, signUp, isLoading } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ActivityIndicator color="#61F5CD" />
      </SafeAreaView>
    );
  }

  if (user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.signedInContent}>
          <Text style={styles.title}>You&apos;re signed in.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/')}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>Continue to PulseGrid</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const handleSubmit = async () => {
    setSubmitting(true);
    setFormError(null);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp(name, email, password);
      }
      router.replace('/');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Authentication failed.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.content}
      >
        <View style={styles.brandMark}>
          <View style={[styles.markCell, styles.markCellDim]} />
          <View style={[styles.markCell, styles.markCellBright]} />
          <View style={[styles.markCell, styles.markCellBright]} />
          <View style={[styles.markCell, styles.markCellDim]} />
        </View>
        <Text style={styles.eyebrow}>PULSEGRID</Text>
        <Text style={styles.title}>
          {mode === 'login' ? 'Welcome back.' : 'Create account.'}
        </Text>
        <Text style={styles.subtitle}>
          {mode === 'login'
            ? 'Sign in to keep your reflex progress.'
            : 'Set up a local player profile.'}
        </Text>

        {mode === 'register' && (
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Player name"
            placeholderTextColor="#73869A"
            style={styles.input}
            autoCapitalize="words"
          />
        )}
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor="#73869A"
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor="#73869A"
          style={styles.input}
          secureTextEntry
          autoComplete="password"
        />

        {formError && <Text style={styles.error}>{formError}</Text>}

        <Pressable
          accessibilityRole="button"
          onPress={() => void handleSubmit()}
          disabled={submitting}
          style={[styles.primaryButton, submitting && styles.buttonDisabled]}
        >
          {submitting ? (
            <ActivityIndicator color="#080F1A" />
          ) : (
            <Text style={styles.primaryButtonText}>
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setFormError(null);
          }}
          style={styles.switchButton}
        >
          <Text style={styles.switchText}>
            {mode === 'login'
              ? 'New player? Create an account'
              : 'Already have an account? Sign in'}
          </Text>
        </Pressable>

        {mode === 'login' && (
          <Text style={styles.demoText}>
            Demo: player@pulsegrid.app / pulsegrid
          </Text>
        )}

        {user && (
          <Link href="/" asChild>
            <Pressable accessibilityRole="button" style={styles.switchButton}>
              <Text style={styles.switchText}>Continue</Text>
            </Pressable>
          </Link>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#080F1A' },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  signedInContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  brandMark: {
    width: 28,
    height: 28,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
  },
  markCell: { width: 11, height: 11, borderRadius: 3 },
  markCellDim: { backgroundColor: '#285B5A' },
  markCellBright: { backgroundColor: '#61F5CD' },
  eyebrow: {
    marginTop: 18,
    color: '#78A19F',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
  },
  title: {
    marginTop: 8,
    color: '#F4F7FA',
    fontSize: 38,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 24,
    color: '#96A6B8',
    lineHeight: 20,
  },
  input: {
    height: 52,
    marginBottom: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#263447',
    borderRadius: 14,
    backgroundColor: '#0E1927',
    color: '#F4F7FA',
  },
  error: { marginBottom: 10, color: '#FF9A9A', fontSize: 12 },
  primaryButton: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#61F5CD',
  },
  primaryButtonText: { color: '#080F1A', fontSize: 14, fontWeight: '800' },
  buttonDisabled: { opacity: 0.7 },
  switchButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  switchText: { color: '#61F5CD', fontSize: 12, fontWeight: '700' },
  demoText: {
    marginTop: 4,
    color: '#73869A',
    fontSize: 10,
    textAlign: 'center',
  },
});

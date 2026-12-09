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

export type AuthUser = {
  name: string;
  email: string;
};

type StoredAccount = AuthUser & {
  password: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
};

const accountKey = 'pulsegrid.account';
const sessionKey = 'pulsegrid.session';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const storedSession = await AsyncStorage.getItem(sessionKey);
        if (storedSession) {
          const parsed: unknown = JSON.parse(storedSession);
          if (
            parsed &&
            typeof parsed === 'object' &&
            typeof (parsed as Record<string, unknown>).name === 'string' &&
            typeof (parsed as Record<string, unknown>).email === 'string'
          ) {
            setUser(parsed as AuthUser);
          }
        }
      } catch {
        setError('Could not restore your session.');
      } finally {
        setIsLoading(false);
      }
    };

    void restoreSession();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      throw new Error('Enter your email and password.');
    }

    const demoEmail = 'player@pulsegrid.app';
    const demoPassword = 'pulsegrid';
    let account: StoredAccount | null = null;
    const storedAccount = await AsyncStorage.getItem(accountKey);

    if (storedAccount) {
      const parsed: unknown = JSON.parse(storedAccount);
      if (
        parsed &&
        typeof parsed === 'object' &&
        typeof (parsed as Record<string, unknown>).name === 'string' &&
        typeof (parsed as Record<string, unknown>).email === 'string' &&
        typeof (parsed as Record<string, unknown>).password === 'string'
      ) {
        account = parsed as StoredAccount;
      }
    }

    const validAccount =
      account &&
      account.email === normalizedEmail &&
      account.password === password;
    const validDemo =
      normalizedEmail === demoEmail &&
      password === demoPassword;

    if (!validAccount && !validDemo) {
      throw new Error('Email or password is incorrect.');
    }

    const nextUser: AuthUser = validDemo
      ? { name: 'Pulse Player', email: demoEmail }
      : { name: account!.name, email: account!.email };

    await AsyncStorage.setItem(sessionKey, JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  const signUp = useCallback(async (
    name: string,
    email: string,
    password: string,
  ) => {
    setError(null);
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedName || !normalizedEmail || !password) {
      throw new Error('Complete every field.');
    }
    if (!normalizedEmail.includes('@')) {
      throw new Error('Enter a valid email address.');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const account: StoredAccount = {
      name: normalizedName,
      email: normalizedEmail,
      password,
    };
    const nextUser: AuthUser = {
      name: account.name,
      email: account.email,
    };

    await AsyncStorage.setItem(accountKey, JSON.stringify(account));
    await AsyncStorage.setItem(sessionKey, JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  const signOut = useCallback(async () => {
    await AsyncStorage.removeItem(sessionKey);
    setUser(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isLoading,
    error,
    signIn,
    signUp,
    signOut,
    clearError,
  }), [user, isLoading, error, signIn, signUp, signOut, clearError]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return context;
}

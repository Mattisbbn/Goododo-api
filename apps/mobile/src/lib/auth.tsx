import * as SecureStore from 'expo-secure-store';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { ApiError, authApi, type Session, type User } from './api';
import { authenticateGoogle } from './social-auth';

const TOKEN_KEY = 'goododo.session';
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

type AuthState = {
  supported: boolean;
  user: User | null;
  restoring: boolean;
  restoreError: string | null;
  busy: boolean;
  retryRestore: () => void;
  sendEmailCode: (email: string) => Promise<string | false>;
  verifyEmailCode: (attempt: string, code: string) => Promise<boolean>;
  google: () => Promise<boolean>;
  logout: () => Promise<boolean>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [restoring, setRestoring] = useState(supported);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);

  useEffect(() => {
    if (!supported) return;
    const controller = new AbortController();

    async function restore() {
      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        if (!token || controller.signal.aborted) return;
        const user = await authApi.user(token, controller.signal);
        if (!controller.signal.aborted) setSession({ token, user });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) {
          try {
            await SecureStore.deleteItemAsync(TOKEN_KEY);
            return;
          } catch {
            // Report the storage error while keeping the app available as a guest.
          }
        }
        if (!controller.signal.aborted) setRestoreError('Impossible de restaurer la session.');
      } finally {
        if (!controller.signal.aborted) setRestoring(false);
      }
    }

    void restore();

    return () => controller.abort();
  }, [restoreAttempt]);

  function retryRestore() {
    if (restoring || operation.current) return;
    setRestoreError(null);
    setRestoring(true);
    setRestoreAttempt((attempt) => attempt + 1);
  }

  async function run<T>(action: () => Promise<T>): Promise<T | false> {
    if (restoring || operation.current) return false;

    operation.current = true;
    setBusy(true);
    try {
      if (!supported || !(await SecureStore.isAvailableAsync())) {
        throw new Error('Le stockage sécurisé est indisponible sur cet appareil.');
      }
      return await action();
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function save(next: Session): Promise<boolean> {
    try {
      await SecureStore.setItemAsync(TOKEN_KEY, next.token, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } catch {
      await authApi.logout(next.token).catch(() => undefined);
      throw new Error('Impossible d’enregistrer la session sur cet appareil.');
    }

    setSession(next);
    setRestoreError(null);
    return true;
  }

  return (
    <AuthContext
      value={{
        supported,
        user: session?.user ?? null,
        restoring,
        restoreError,
        busy,
        retryRestore,
        sendEmailCode: (email) => run(async () => (await authApi.sendEmailCode(email)).attempt),
        verifyEmailCode: (attempt, code) => run(async () => save(await authApi.verifyEmailCode(attempt, code))),
        google: () =>
          run(async () => {
            const result = await authenticateGoogle(session?.token);
            return typeof result === 'boolean' ? result : save(result);
          }),
        logout: () =>
          run(async () => {
            if (!session) return false;
            try {
              await authApi.logout(session.token);
            } catch (error) {
              if (!(error instanceof ApiError) || error.status !== 401) throw error;
            }

            setSession(null);
            await SecureStore.deleteItemAsync(TOKEN_KEY);
            return true;
          }),
      }}
    >
      {children}
    </AuthContext>
  );
}

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider est requis.');
  return auth;
}

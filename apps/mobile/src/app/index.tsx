import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, StyleSheet, Text, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { checkApiHealth } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function HomeScreen() {
  const isDark = useColorScheme() === 'dark';
  const [apiStatus, setApiStatus] = useState('Connexion à l’API…');
  const [apiError, setApiError] = useState(false);
  const [healthAttempt, setHealthAttempt] = useState(0);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const { user, restoring, restoreError, retryRestore, busy, logout } = useAuth();

  useEffect(() => {
    const request = new AbortController();

    checkApiHealth(request.signal).then(
      () => {
        if (!request.signal.aborted) setApiStatus('API connectée');
      },
      (error: Error) => {
        if (!request.signal.aborted) {
          setApiStatus(error.message);
          setApiError(true);
        }
      },
    );

    return () => request.abort();
  }, [healthAttempt]);

  async function signOut() {
    setLogoutError(null);
    try {
      await logout();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'La déconnexion a échoué.');
    }
  }

  return (
    <SafeAreaView style={[styles.page, isDark && styles.darkPage]}>
      <StatusBar style="auto" />
      <Text accessibilityRole="header" style={[styles.title, isDark && styles.darkText]}>
        Goododo
      </Text>
      <Text accessibilityLiveRegion="polite" style={[styles.status, isDark && styles.darkText]}>
        {apiStatus}
      </Text>
      {apiError && (
        <Button
          title="Retester l’API"
          onPress={() => {
            setApiStatus('Connexion à l’API…');
            setApiError(false);
            setHealthAttempt((attempt) => attempt + 1);
          }}
        />
      )}
      {restoring && <ActivityIndicator accessibilityLabel="Restauration de la session" />}
      {restoreError && <Text accessibilityRole="alert">{restoreError}</Text>}
      {restoreError && <Button title="Réessayer" onPress={retryRestore} disabled={busy} />}
      {user && <Text style={[styles.status, isDark && styles.darkText]}>{user.email}</Text>}
      <Button title={user ? 'Compte' : 'Connexion'} onPress={() => router.push('/auth')} />
      {user && <Button title="Déconnexion" onPress={() => void signOut()} disabled={busy} />}
      {logoutError && <Text accessibilityRole="alert">{logoutError}</Text>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#ffffff',
  },
  darkPage: {
    backgroundColor: '#111111',
  },
  title: {
    color: '#111111',
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
  },
  status: {
    marginTop: 8,
    color: '#111111',
    textAlign: 'center',
  },
  darkText: {
    color: '#ffffff',
  },
});

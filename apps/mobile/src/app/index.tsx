import { StatusBar } from 'expo-status-bar';
import { Link, Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { checkApiHealth } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function HomeRoute() {
  const { completed } = useOnboarding();
  return completed ? <HomeScreen /> : <Redirect href="/onboarding/welcome" />;
}

function HomeScreen() {
  const isDark = useColorScheme() === 'dark';
  const iconColor = isDark ? '#ffffff' : '#111111';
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mon profil"
        onPress={() => router.navigate('/profile')}
        style={styles.profileButton}>
        <View style={[styles.profileHead, { borderColor: iconColor }]} />
        <View style={[styles.profileBody, { borderColor: iconColor }]} />
      </Pressable>
      <View style={styles.home}>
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
        {__DEV__ && <Link href="/sleep-acoustics" style={[styles.status, isDark && styles.darkText]}>
          Test acoustique du sommeil
        </Link>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: '#ffffff',
  },
  home: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  profileButton: { width: 44, height: 44, alignSelf: 'flex-end', alignItems: 'center', justifyContent: 'center', gap: 2 },
  profileHead: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  profileBody: { width: 17, height: 9, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 1.5 },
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

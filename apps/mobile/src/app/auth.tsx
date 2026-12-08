import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Button, ScrollView, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../lib/auth';

export default function AuthScreen() {
  const { supported, user, restoring, busy, sendEmailCode, verifyEmailCode, google } = useAuth();
  const [email, setEmail] = useState('');
  const [attempt, setAttempt] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const disabled = busy || restoring;

  async function submit(action: () => Promise<void>) {
    setError(null);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'L’authentification a échoué.');
    }
  }

  function requestCode() {
    void submit(async () => {
      const id = await sendEmailCode(email.trim());
      if (id) {
        setAttempt(id);
        setCode('');
        setMessage('Le code est valable 10 minutes.');
      }
    });
  }

  function confirmCode() {
    void submit(async () => {
      if (attempt && (await verifyEmailCode(attempt, code))) router.replace('/');
    });
  }

  function signInWithGoogle() {
    void submit(async () => {
      if (await google()) {
        if (user) setMessage('Google a été associé au compte.');
        else router.replace('/');
      }
    });
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <SafeAreaView>
        <Text accessibilityRole="header">{user ? 'Compte' : 'Connexion'}</Text>
        {!supported && <Text>L’authentification est disponible sur l’application iOS et Android.</Text>}
        {supported && !user && !attempt && (
          <>
            <TextInput
              accessibilityLabel="E-mail"
              placeholder="E-mail"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              editable={!disabled}
              value={email}
              onChangeText={setEmail}
            />
            <Button title="Envoyer un code par e-mail" disabled={disabled || !email.trim()} onPress={requestCode} />
          </>
        )}
        {supported && !user && attempt && (
          <>
            <Text>Code envoyé à {email.trim()}</Text>
            <TextInput
              accessibilityLabel="Code reçu par e-mail"
              placeholder="Code à 8 chiffres"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={8}
              value={code}
              onChangeText={(text) => setCode(text.replace(/[^0-9]/g, ''))}
            />
            <Button title="Valider le code" disabled={disabled || code.length !== 8} onPress={confirmCode} />
            <Button title="Renvoyer le code" disabled={disabled} onPress={requestCode} />
            <Button
              title="Modifier l’adresse e-mail"
              disabled={disabled}
              onPress={() => {
                setAttempt(null);
                setCode('');
                setError(null);
                setMessage(null);
              }}
            />
          </>
        )}
        {user && <Text>{user.email}</Text>}
        {supported && (
          <Button
            title={user ? 'Associer Google' : 'Continuer avec Google'}
            disabled={disabled}
            onPress={signInWithGoogle}
          />
        )}
        {disabled && <ActivityIndicator accessibilityLabel="Chargement" />}
        {error && <Text accessibilityRole="alert">{error}</Text>}
        {message && <Text accessibilityLiveRegion="polite">{message}</Text>}
        <Button title="Retour à l’accueil" onPress={() => router.replace('/')} />
      </SafeAreaView>
    </ScrollView>
  );
}

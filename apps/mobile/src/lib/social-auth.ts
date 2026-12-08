import { makeRedirectUri } from 'expo-auth-session';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';

import { authApi, type Session } from './api';

export async function authenticateGoogle(token?: string): Promise<Session | boolean> {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    throw new Error('Ouvre le build de développement Goododo pour te connecter avec Google.');
  }

  const attempt = await authApi.startGoogle(token);
  const browserHost = new URL(attempt.url).hostname;
  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  const loopback = ['localhost', '127.0.0.1', '[::1]'];
  if (apiUrl && loopback.includes(browserHost) && !loopback.includes(new URL(apiUrl).hostname)) {
    throw new Error('Le callback Google pointe vers localhost. Configure une URL HTTPS accessible depuis le téléphone.');
  }

  const redirectUri = makeRedirectUri({ scheme: 'goododo', path: 'auth', native: 'goododo://auth' });
  const result = await WebBrowser.openAuthSessionAsync(attempt.url, redirectUri);
  if (result.type !== 'success') return false;

  const [url, query] = result.url.split('?');
  const code = new URLSearchParams(query).get('code');
  if (url !== redirectUri || !code || !/^[a-zA-Z0-9]{64}$/.test(code)) {
    throw new Error('Retour vers Goododo invalide.');
  }

  const body = { attempt: attempt.attempt, proof: attempt.proof, code };
  if (token) {
    await authApi.completeGoogleLink(body, token);
    return true;
  }

  return authApi.completeGoogle(body);
}

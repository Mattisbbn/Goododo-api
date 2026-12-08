function apiUrl(): string {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

  if (!apiUrl) {
    throw new Error('Renseigne EXPO_PUBLIC_API_URL pour connecter l’API.');
  }

  return apiUrl;
}

export async function checkApiHealth(signal: AbortSignal): Promise<void> {
  const url = apiUrl();
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, 8_000);
  signal.addEventListener('abort', abort);
  if (signal.aborted) abort();

  try {
    const response = await fetch(`${url}/api/health`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(response.status, `L’API répond avec une erreur HTTP ${response.status}.`);
    }
    if ((await response.json().catch(() => null))?.status !== 'ok') {
      throw new ApiError(response.status, 'Réponse de santé de l’API invalide.');
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) throw new Error('Délai de réponse de l’API dépassé.');
    throw new Error(`Impossible de joindre l’API à ${url}.`);
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export type User = { id: number; name: string; email: string };
export type Session = { token: string; user: User };
type Attempt = { attempt: string; proof: string; url: string };
type AttemptProof = { attempt: string; proof: string; code: string };

async function authRequest<T>(
  path: string,
  { body, token, signal }: { body?: object; token?: string; signal?: AbortSignal } = {},
): Promise<T> {
  const url = apiUrl();
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, 20_000);
  signal?.addEventListener('abort', abort);
  if (signal?.aborted) abort();

  try {
    const response = await fetch(`${url}/api/auth${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'omit',
      signal: controller.signal,
    });

    if (response.status === 204) return undefined as T;

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const errors = data?.errors as Record<string, string[]> | undefined;
      const message = errors ? Object.values(errors).flat().join('\n') : data?.message;
      if (response.status >= 500 && response.status !== 503) {
        throw new ApiError(response.status, 'Le service d’authentification est indisponible.');
      }
      throw new ApiError(response.status, message || 'La demande d’authentification a échoué.');
    }

    if (!data) throw new Error('Réponse de l’API invalide.');
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error(controller.signal.aborted ? 'L’API a mis trop de temps à répondre.' : 'API indisponible.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export const authApi = {
  sendEmailCode: (email: string) => authRequest<{ attempt: string }>('/email/start', { body: { email } }),
  verifyEmailCode: (attempt: string, code: string) => authRequest<Session>('/email/verify', { body: { attempt, code } }),
  user: (token: string, signal: AbortSignal) => authRequest<User>('/user', { token, signal }),
  logout: (token: string) => authRequest<void>('/logout', { body: {}, token }),
  startGoogle: (token?: string) =>
    authRequest<Attempt>(`/social/google/${token ? 'link' : 'start'}`, { body: {}, token }),
  completeGoogle: (body: AttemptProof) =>
    authRequest<Session>('/social/google/complete', { body }),
  completeGoogleLink: (body: AttemptProof, token: string) =>
    authRequest<{ provider: 'google' }>('/social/google/complete-link', { body, token }),
};

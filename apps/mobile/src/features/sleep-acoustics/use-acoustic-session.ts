import { useFocusEffect } from 'expo-router';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { recorder, sessionPlayback, sessionStore, type MicrophonePermission, type SessionSummary } from './acoustics-native';

const initialStatus: Awaited<ReturnType<typeof recorder.status>> = { phase: 'idle', live: null };

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Une erreur est survenue.';
}

export function useAcousticSession() {
  const [status, setStatus] = useState(initialStatus);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [permission, setPermission] = useState<MicrophonePermission>('unknown');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const activeOperation = useRef(false);
  const refresh = useRef<() => void>(() => {});

  useFocusEffect(useCallback(() => {
    let active = AppState.currentState === 'active' || AppState.currentState == null;
    let disposed = false;
    let polling = false;
    let refreshRequested = true;
    let lastPhase: typeof initialStatus.phase | undefined;
    let timeout: ReturnType<typeof setTimeout>;

    async function poll() {
      clearTimeout(timeout);
      if (!active || disposed || polling) return;
      polling = true;
      const readStored = refreshRequested;
      refreshRequested = false;
      let delay = 0;
      try {
        const next = await recorder.status();
        if (disposed || !active) return;
        if (next.phase === 'idle' && (readStored || lastPhase !== 'idle')) {
          const stored = await sessionStore.summary();
          if (disposed || !active) return;
          setSummary(stored);
        }
        lastPhase = next.phase;
        setStatus(previous => (
          previous.phase === next.phase && previous.error === next.error &&
          previous.playback === next.playback && !previous.live && !next.live ? previous : next
        ));
        if (next.phase !== 'idle' || next.playback != null) delay = 200;
        setReady(true);
      } catch (failure) {
        lastPhase = undefined;
        delay = 1000;
        if (!disposed) setError(errorMessage(failure));
      } finally {
        polling = false;
        if (!disposed && active) {
          if (refreshRequested) timeout = setTimeout(() => void poll(), 0);
          else if (delay) timeout = setTimeout(() => void poll(), delay);
        }
      }
    }

    function checkPermission() {
      void recorder.permission().then(
        value => { if (!disposed) setPermission(value); },
        failure => { if (!disposed) setError(errorMessage(failure)); },
      );
    }

    refresh.current = () => {
      refreshRequested = true;
      void poll();
    };
    const subscription = AppState.addEventListener('change', state => {
      active = state === 'active';
      clearTimeout(timeout);
      if (active) {
        checkPermission();
        refresh.current();
      }
    });
    if (active) {
      checkPermission();
      void poll();
    }
    return () => {
      disposed = true;
      subscription.remove();
      clearTimeout(timeout);
      refresh.current = () => {};
      void sessionPlayback.stop().catch(() => {});
    };
  }, []));

  async function run(operation: () => Promise<void>) {
    if (activeOperation.current) return;
    activeOperation.current = true;
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      activeOperation.current = false;
      setBusy(false);
      refresh.current();
    }
  }

  return {
    status, summary, permission, error: error ?? status.error, busy, ready,
    toggleCapture: () => run(async () => {
      if (status.phase === 'recording') {
        await recorder.stop();
        setStatus(previous => ({ ...previous, phase: 'stopping' }));
        return;
      }
      if (status.phase !== 'idle' || summary) return;
      const current = await recorder.requestPermission();
      setPermission(current);
      if (current === 'granted') {
        await recorder.start();
        setStatus(previous => ({ ...previous, phase: 'starting' }));
      }
    }),
    play: (start: number, end: number) => run(() => sessionPlayback.play(start, end)),
    stopPlayback: () => run(sessionPlayback.stop),
    exportSummary: () => run(async () => {
      if (!await isAvailableAsync()) throw new Error('Le partage de fichiers est indisponible sur cet appareil.');
      await shareAsync(await sessionStore.prepareExport(), {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: 'Exporter les mesures',
      });
    }),
    remove: () => run(async () => {
      await sessionStore.remove();
      setSummary(null);
    }),
  };
}

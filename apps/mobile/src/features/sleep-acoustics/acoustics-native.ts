import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

import type { ModelCategory, ModelStatus } from './classification';
import type { TimelineData } from './sound-moments';

export type RespiratoryReadings = {
  breathingRate?: number | null;
  breathingRegularity?: number | null;
  signalToNoiseDb?: number | null;
};

export type MicrophonePermission = 'unknown' | 'granted' | 'denied' | 'blocked';

export type LiveSignal = {
  duration: number;
};

export type SessionSummary = RespiratoryReadings & {
  duration: number;
  analyzableDuration: number;
  unusablePercent: number;
  meanDbfs: number | null;
  maxDbfs: number | null;
  peakDbfs: number | null;
  silenceDuration: number;
  silenceCount: number;
  processingMs: number;
  snoringCount: number | null;
  snoringDuration: number | null;
  modelStatus?: ModelStatus;
  eventCounts?: Record<ModelCategory, number | null>;
  classifiedDuration?: number;
  droppedModelWindows?: number;
  modelProcessingMs?: number;
  reason: 'stopped' | 'interrupted' | 'limit' | 'error';
};

type CaptureStatus = {
  phase: 'idle' | 'starting' | 'recording' | 'stopping';
  error?: string | null;
  playback?: number | null;
  live?: string | null;
};

/** Bridge du dev build. La capture, le calcul et l’écriture restent actifs sans React. */
type SleepAcousticsNative = {
  status(): Promise<CaptureStatus>;
  start(): Promise<void>;
  stop(): Promise<void>;
  permission(): Promise<MicrophonePermission>;
  requestPermission(): Promise<MicrophonePermission>;
  summary(): Promise<string>;
  timeline?(): Promise<string>;
  play(start: number, end: number): Promise<void>;
  stopPlayback(): Promise<void>;
  remove(): Promise<void>;
  prepareExport(): Promise<string>;
};

const nativeModule = Platform.OS === 'web' ? null : requireOptionalNativeModule<SleepAcousticsNative>('SleepAcoustics');
export const acousticsAvailable = nativeModule !== null;

function native() {
  if (!nativeModule) throw new Error('Un dev build Goododo avec le module SleepAcoustics est requis.');
  return nativeModule;
}

const androidMic = PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
let lastAndroidPermission: MicrophonePermission = 'unknown';

export const recorder = {
  async permission(): Promise<MicrophonePermission> {
    if (Platform.OS === 'android') {
      if (await PermissionsAndroid.check(androidMic)) return 'granted';
      return lastAndroidPermission;
    }
    return native().permission();
  },
  async requestPermission(): Promise<MicrophonePermission> {
    if (Platform.OS !== 'android') return native().requestPermission();
    if (await PermissionsAndroid.check(androidMic)) return 'granted';
    const result = Number(Platform.Version) >= 33
      ? (await PermissionsAndroid.requestMultiple([androidMic, PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS]))[androidMic]
      : await PermissionsAndroid.request(androidMic);
    if (result === PermissionsAndroid.RESULTS.GRANTED) return 'granted';
    lastAndroidPermission = result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : 'denied';
    return lastAndroidPermission;
  },
  start: () => native().start(),
  stop: () => native().stop(),
  async status() {
    const status = await native().status();
    return {
      ...status,
      live: status.live ? (JSON.parse(status.live) as LiveSignal | null) : null,
    };
  },
};

/** Lit les mesures déjà calculées et prépare le fichier de partage local. */
export const sessionStore = {
  async summary(): Promise<SessionSummary | null> {
    return JSON.parse(await native().summary());
  },
  async timeline(): Promise<TimelineData> {
    const module = native();
    if (typeof module.timeline !== 'function') {
      throw new Error('Reconstruisez le dev build pour afficher les moments sonores.');
    }
    return JSON.parse(await module.timeline());
  },
  remove: () => native().remove(),
  prepareExport() {
    const module = native();
    if (typeof module.prepareExport !== 'function') {
      throw new Error('Reconstruisez le dev build pour exporter les mesures.');
    }
    return module.prepareExport();
  },
};

/** Le lecteur applique les bornes A/B sur l’horloge audio native. */
export const sessionPlayback = {
  play: (start: number, end: number) => native().play(start, end),
  stop: () => native().stopPlayback(),
};

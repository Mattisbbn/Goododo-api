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

export type Rating = 1 | 2 | 3 | 4 | 5;

export type NightEvaluation = {
  sleepQuality: Rating | null;
  wakeMood: Rating | null;
  wakeEnergy: Rating | null;
  comment: string | null;
};

export type SessionSummary = RespiratoryReadings & {
  id: string;
  startedAt: number;
  endedAt: number;
  estimatedTimes: boolean;
  evaluation: NightEvaluation | null;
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

/** La capture, le calcul et l’écriture restent actifs sans React. */
type SleepAcousticsNative = {
  status(): Promise<CaptureStatus>;
  start(): Promise<void>;
  stop(): Promise<void>;
  permission(): Promise<MicrophonePermission>;
  requestPermission(): Promise<MicrophonePermission>;
  summary(id: string): Promise<string>;
  history(): Promise<string>;
  saveEvaluation(id: string, evaluation: string): Promise<void>;
  timeline(id: string): Promise<string>;
  play(id: string, start: number, end: number): Promise<void>;
  stopPlayback(): Promise<void>;
  remove(id: string): Promise<void>;
  prepareExport(id: string): Promise<string>;
};

const nativeModule = Platform.OS === 'web' ? null : requireOptionalNativeModule<SleepAcousticsNative>('SleepAcoustics');
export const acousticsAvailable = typeof nativeModule?.history === 'function';

function native() {
  if (!nativeModule || !acousticsAvailable) throw new Error('Un nouveau build Goododo iOS ou Android est requis.');
  return nativeModule;
}

let lastAndroidPermission: MicrophonePermission = 'unknown';

export const recorder = {
  async permission(): Promise<MicrophonePermission> {
    if (Platform.OS === 'android') {
      if (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)) return 'granted';
      return lastAndroidPermission;
    }
    return native().permission();
  },
  async requestPermission(): Promise<MicrophonePermission> {
    if (Platform.OS !== 'android') return native().requestPermission();
    const androidMic = PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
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

export const sessionStore = {
  async summary(id: string): Promise<SessionSummary | null> {
    return JSON.parse(await native().summary(id));
  },
  async history(): Promise<SessionSummary[]> {
    const nights: SessionSummary[] = JSON.parse(await native().history());
    return nights.sort((a, b) => b.startedAt - a.startedAt || b.endedAt - a.endedAt);
  },
  saveEvaluation(id: string, evaluation: NightEvaluation) {
    return native().saveEvaluation(id, JSON.stringify(evaluation));
  },
  async timeline(id: string): Promise<TimelineData> {
    return JSON.parse(await native().timeline(id));
  },
  remove: (id: string) => native().remove(id),
  prepareExport: (id: string) => native().prepareExport(id),
};

/** Le lecteur applique les bornes A/B sur l’horloge audio native. */
export const sessionPlayback = {
  play: (id: string, start: number, end: number) => native().play(id, start, end),
  stop: () => native().stopPlayback(),
};

import { darkTheme, lightTheme } from '@/features/design/theme';

import type { Rating, SessionSummary } from './acoustics-native';

export const ratingLevels: readonly Rating[] = [1, 2, 3, 4, 5];
export const qualityLabels = ['Très mauvaise', 'Mauvaise', 'Moyenne', 'Bonne', 'Excellente'];
export const moodIcons = ['😞', '🙁', '😐', '🙂', '😄'];
export const moodLabels = ['Très triste', 'Triste', 'Neutre', 'De bonne humeur', 'Très joyeux'];
export const energyLabels = ['Épuisé', 'Fatigué', 'Énergie moyenne', 'En forme', 'Plein d’énergie'];

const nightDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const nightTime = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function recordingDate(night: SessionSummary) {
  return nightDate.format(night.startedAt);
}

export function recordingHours(night: SessionSummary) {
  return `Début ${nightTime.format(night.startedAt)} · Fin ${nightTime.format(night.endedAt)}${night.estimatedTimes ? ' (estimés)' : ''}`;
}

export function palette(dark: boolean) {
  const colors = dark ? darkTheme : lightTheme;
  return { page: colors.background, panel: colors.surface, text: colors.text, muted: colors.muted,
    line: colors.line, accent: colors.lime, onAccent: colors.onLime, danger: colors.danger, chart: colors.raised };
}

export type Palette = ReturnType<typeof palette>;

export function timecode(seconds: number, precision = false) {
  const total = Math.floor(Math.max(0, seconds) * 1000 + 1e-6);
  const hours = Math.floor(total / 3_600_000).toString().padStart(2, '0');
  const minutes = Math.floor(total / 60_000 % 60).toString().padStart(2, '0');
  const secs = Math.floor(total / 1000 % 60).toString().padStart(2, '0');
  const fraction = Math.floor(total % 1000 / 10).toString().padStart(2, '0');
  return `${hours}:${minutes}:${secs}${precision ? `.${fraction}` : ''}`;
}


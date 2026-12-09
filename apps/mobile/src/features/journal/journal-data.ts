import type { Rating } from '@/features/sleep-acoustics/acoustics-native';

export const moods = [
  { value: 1, label: 'Dure', icon: 'mood-1' },
  { value: 2, label: 'Bof', icon: 'mood-2' },
  { value: 3, label: 'Moyenne', icon: 'mood-3' },
  { value: 4, label: 'Bien', icon: 'mood-4' },
  { value: 5, label: 'Top', icon: 'mood-5' },
] as const;

export const energyLabels = ['À plat', 'Fatigué·e', 'Moyenne', 'En forme', 'Plein d’énergie'];
export const sleepPatterns = ['En une fois', 'En plusieurs fois', 'Juste une sieste'];
export const factors = ['Garde de nuit', 'Bébé', 'Café', 'Écrans', 'Stress', 'Sport'];
export const noteDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

export function dailyNoteId(timestamp: number) {
  const date = new Date(timestamp);
  return `night-${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function asRating(value: string | undefined): Rating | null {
  return moods.find(mood => String(mood.value) === value)?.value ?? null;
}

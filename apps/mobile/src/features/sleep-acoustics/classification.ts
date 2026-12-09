export type AcousticCategory =
  | 'breathing'
  | 'snoring'
  | 'cough'
  | 'speech'
  | 'movement'
  | 'environment'
  | 'silence'
  | 'unknown';

export const modelCategories = ['breathing', 'snoring', 'cough', 'speech', 'environment'] as const;
export type ModelCategory = (typeof modelCategories)[number];
export type ModelStatus = 'unavailable' | 'error' | 'unusable' | 'no_events' | 'measured';

export type AcousticEvent = {
  category: AcousticCategory;
  start: number;
  duration: number;
  confidence: number | null;
  source: string;
};

export const categoryLabels: Record<AcousticCategory, string> = {
  breathing: 'Respiration',
  snoring: 'Ronflement',
  cough: 'Toux',
  speech: 'Parole',
  movement: 'Mouvement dans le lit',
  environment: 'Bruit environnemental',
  silence: 'Silence relatif',
  unknown: 'Événement inconnu',
};

export const ageOptions = [
  { value: '18_24', label: '18–24 ans' },
  { value: '25_34', label: '25–34 ans' },
  { value: '35_44', label: '35–44 ans' },
  { value: '45_54', label: '45–54 ans' },
  { value: '55_64', label: '55–64 ans' },
  { value: '65_plus', label: '65 ans et plus' },
] as const;

export const workStatusOptions = [
  { value: 'active', label: 'Actif' },
  { value: 'inactive', label: 'Non actif' },
] as const;

export const workScheduleOptions = [
  { value: 'regular', label: 'Réguliers' },
  { value: 'variable', label: 'Variables' },
] as const;

export const goalOptions = [
  { value: 'recover_better', label: 'Mieux récupérer' },
  { value: 'sleep_enough', label: 'Dormir suffisamment' },
  { value: 'regular_rhythm', label: 'Retrouver un rythme régulier' },
  { value: 'more_energy', label: 'Avoir plus d’énergie' },
] as const;

export const sleepModeOptions = [
  {
    value: 'automatic',
    label: 'Adapter automatiquement',
    description: 'Goododo apprend progressivement votre rythme à partir de vos saisies quotidiennes.',
  },
  {
    value: 'manual',
    label: 'Renseigner manuellement',
    description: 'Indiquez vos horaires habituels de sommeil.',
  },
] as const;

type AgeRange = (typeof ageOptions)[number]['value'];
type WorkSchedule = (typeof workScheduleOptions)[number]['value'];
type SleepGoal = (typeof goalOptions)[number]['value'];

// Times are local minutes since midnight, independent of any date or time zone.
export type SleepHours = {
  bedtime: number | null;
  wakeTime: number | null;
};

export type Work = { status: 'inactive' } | { status: 'active'; schedule: WorkSchedule | null };

type ManualRhythm = { mode: 'manual'; usual: SleepHours; restDays: SleepHours | null };
type CompleteHours = { bedtime: number; wakeTime: number };
type CompleteRoutine = { mode: 'manual'; usual: CompleteHours; restDays: CompleteHours | null };

export type SleepRhythm = { mode: 'automatic' } | ManualRhythm;

export type OnboardingData = {
  ageRange: AgeRange | null;
  work: Work | null;
  goals: SleepGoal[];
  sleepRhythm: SleepRhythm | null;
};

export const emptySleepHours: SleepHours = { bedtime: null, wakeTime: null };

export function hasRequiredProfile({ ageRange, work }: OnboardingData) {
  return ageRange !== null && (
    work?.status === 'inactive' || (work?.status === 'active' && work.schedule !== null)
  );
}

export function hasRequiredRoutine(rhythm: ManualRhythm): rhythm is CompleteRoutine {
  return (
    rhythm.usual.bedtime !== null &&
    rhythm.usual.wakeTime !== null &&
    (rhythm.restDays === null || (rhythm.restDays.bedtime !== null && rhythm.restDays.wakeTime !== null))
  );
}

export function formatTime(value: number) {
  const hours = String(Math.floor(value / 60)).padStart(2, '0');
  const minutes = String(value % 60).padStart(2, '0');
  return `${hours}:${minutes}`;
}

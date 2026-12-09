import { Text, View } from 'react-native';

import {
  ageOptions,
  formatTime,
  goalOptions,
  hasRequiredRoutine,
  sleepModeOptions,
  workScheduleOptions,
  workStatusOptions,
  type OnboardingData,
} from '../onboarding-data';
import { useOnboardingColors } from './onboarding-button';

export function OnboardingSummary({ data }: { data: OnboardingData }) {
  const { ageRange, work, goals, sleepRhythm } = data;
  const { foreground } = useOnboardingColors();
  const ageLabel = ageOptions.find(({ value }) => value === ageRange)?.label;
  const workLabel = workStatusOptions.find(({ value }) => value === work?.status)?.label;
  const schedule = work?.status === 'active' ? work.schedule : null;
  const scheduleLabel = workScheduleOptions.find(({ value }) => value === schedule)?.label;
  const goalLabels = goalOptions.filter(({ value }) => goals.includes(value)).map(({ label }) => label);
  const modeLabel = sleepModeOptions.find(({ value }) => value === sleepRhythm?.mode)?.label;
  const routine = sleepRhythm?.mode === 'manual' && hasRequiredRoutine(sleepRhythm) ? sleepRhythm : null;
  const restDays = routine?.restDays;

  const rows = [
    { label: 'Tranche d’âge', value: ageLabel },
    { label: 'Situation professionnelle', value: workLabel },
    { label: 'Horaires de travail', value: scheduleLabel },
    { label: 'Objectifs de sommeil', value: goalLabels.join(', ') },
    { label: 'Mode de sommeil', value: modeLabel },
    { label: 'Coucher habituel', value: routine ? formatTime(routine.usual.bedtime) : undefined },
    { label: 'Réveil habituel', value: routine ? formatTime(routine.usual.wakeTime) : undefined },
    { label: 'Horaires différents les jours de repos', value: routine && (restDays ? 'Oui' : 'Non') },
    { label: 'Coucher les jours de repos', value: restDays ? formatTime(restDays.bedtime) : undefined },
    { label: 'Réveil les jours de repos', value: restDays ? formatTime(restDays.wakeTime) : undefined },
  ];

  return (
    <View style={{ gap: 12 }}>
      {rows.map(({ label, value }) => value ? (
        <Text key={label} style={{ color: foreground }}>
          <Text style={{ fontWeight: '600' }}>{label} : </Text>{value}
        </Text>
      ) : null)}
    </View>
  );
}

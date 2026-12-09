import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useOnboardingColors } from '@/features/onboarding/components/onboarding-button';
import { OnboardingLayout } from '@/features/onboarding/components/onboarding-layout';
import { TimeField } from '@/features/onboarding/components/time-field';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { emptySleepHours, hasRequiredRoutine, type SleepHours } from '@/features/onboarding/onboarding-data';

export default function RoutineScreen() {
  const { data: { sleepRhythm }, setData } = useOnboarding();
  const { foreground } = useOnboardingColors();
  const routine = sleepRhythm?.mode === 'manual' ? sleepRhythm : null;

  function setTime(group: 'usual' | 'restDays', field: keyof SleepHours, time: number) {
    setData((draft) => {
      const current = draft.sleepRhythm;
      if (current?.mode !== 'manual') return draft;
      const hours = current[group];
      if (!hours) return draft;

      return { ...draft, sleepRhythm: { ...current, [group]: { ...hours, [field]: time } } };
    });
  }

  function toggleRestDays() {
    setData((draft) => {
      const current = draft.sleepRhythm;
      if (current?.mode !== 'manual') return draft;
      return {
        ...draft,
        sleepRhythm: { ...current, restDays: current.restDays ? null : emptySleepHours },
      };
    });
  }

  return (
    <OnboardingLayout
      step="/onboarding/routine"
      title="Configuration du rythme"
      primary={{
        label: 'Terminer',
        disabled: !routine || !hasRequiredRoutine(routine),
        onPress: () => router.navigate('/onboarding/summary'),
      }}>
      {routine && (
        <>
          <TimeField
            label="Heure habituelle de coucher *"
            value={routine.usual.bedtime}
            defaultValue={22 * 60}
            onChange={(time) => setTime('usual', 'bedtime', time)}
          />
          <TimeField
            label="Heure habituelle de réveil *"
            value={routine.usual.wakeTime}
            defaultValue={7 * 60}
            onChange={(time) => setTime('usual', 'wakeTime', time)}
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel="Horaires différents les jours de repos"
            aria-checked={routine.restDays !== null}
            onPress={toggleRestDays}
            style={styles.checkbox}>
            <View style={[styles.box, { borderColor: foreground }]}>
              {routine.restDays && <Text style={{ color: foreground }}>✓</Text>}
            </View>
            <Text style={{ color: foreground, flexShrink: 1 }}>Horaires différents les jours de repos</Text>
          </Pressable>
          {routine.restDays && (
            <>
              <TimeField
                label="Heure de coucher les jours de repos *"
                value={routine.restDays.bedtime}
                defaultValue={routine.usual.bedtime ?? 22 * 60}
                onChange={(time) => setTime('restDays', 'bedtime', time)}
              />
              <TimeField
                label="Heure de réveil les jours de repos *"
                value={routine.restDays.wakeTime}
                defaultValue={routine.usual.wakeTime ?? 7 * 60}
                onChange={(time) => setTime('restDays', 'wakeTime', time)}
              />
            </>
          )}
        </>
      )}
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  checkbox: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12 },
  box: { width: 24, height: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});

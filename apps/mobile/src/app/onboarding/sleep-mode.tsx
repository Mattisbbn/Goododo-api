import { router } from 'expo-router';

import { OnboardingLayout } from '@/features/onboarding/components/onboarding-layout';
import { SingleSelectGroup } from '@/features/onboarding/components/single-select-group';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { emptySleepHours, sleepModeOptions, type SleepRhythm } from '@/features/onboarding/onboarding-data';

export default function SleepModeScreen() {
  const { data, setData } = useOnboarding();
  const mode = data.sleepRhythm?.mode ?? null;

  function chooseMode(nextMode: SleepRhythm['mode']) {
    setData((draft) => {
      if (draft.sleepRhythm?.mode === nextMode) return draft;
      const sleepRhythm = nextMode === 'manual'
        ? { mode: nextMode, usual: emptySleepHours, restDays: null }
        : { mode: nextMode };
      return { ...draft, sleepRhythm };
    });
    router.navigate(nextMode === 'manual' ? '/onboarding/routine' : '/onboarding/summary');
  }

  return (
    <OnboardingLayout
      step="/onboarding/sleep-mode"
      title="Choix du rythme de sommeil *">
      <SingleSelectGroup
        options={sleepModeOptions}
        value={mode}
        onChange={chooseMode}
      />
    </OnboardingLayout>
  );
}

import { router } from 'expo-router';
import { View } from 'react-native';

import { OnboardingLayout } from '@/features/onboarding/components/onboarding-layout';
import { SelectableOption } from '@/features/onboarding/components/single-select-group';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { goalOptions } from '@/features/onboarding/onboarding-data';

export default function GoalScreen() {
  const { data, setData } = useOnboarding();

  function continueToMode() {
    router.navigate('/onboarding/sleep-mode');
  }

  return (
    <OnboardingLayout
      step="/onboarding/goal"
      title="Objectifs de sommeil"
      primary={{ label: 'Continuer', onPress: continueToMode }}
      secondary={{
        label: 'Passer',
        onPress: () => {
          setData((draft) => ({ ...draft, goals: [] }));
          continueToMode();
        },
      }}>
      <View style={{ gap: 8 }}>
        {goalOptions.map(({ value, label }) => (
          <SelectableOption
            key={value}
            role="checkbox"
            label={label}
            selected={data.goals.includes(value)}
            onPress={() => setData((draft) => ({
              ...draft,
              goals: draft.goals.includes(value)
                ? draft.goals.filter((goal) => goal !== value)
                : [...draft.goals, value],
            }))}
          />
        ))}
      </View>
    </OnboardingLayout>
  );
}

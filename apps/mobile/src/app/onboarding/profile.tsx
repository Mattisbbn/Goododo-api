import { router } from 'expo-router';

import { OnboardingLayout } from '@/features/onboarding/components/onboarding-layout';
import { SelectField, SingleSelectGroup } from '@/features/onboarding/components/single-select-group';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import {
  ageOptions,
  hasRequiredProfile,
  workScheduleOptions,
  workStatusOptions,
} from '@/features/onboarding/onboarding-data';

export default function ProfileScreen() {
  const { data, setData } = useOnboarding();
  const { ageRange, work } = data;

  return (
    <OnboardingLayout
      step="/onboarding/profile"
      title="Informations principales"
      primary={{
        label: 'Continuer',
        disabled: !hasRequiredProfile(data),
        onPress: () => router.navigate('/onboarding/goal'),
      }}>
      <SelectField
        label="Tranche d’âge *"
        options={ageOptions}
        value={ageRange}
        onChange={(ageRange) => setData((draft) => ({ ...draft, ageRange }))}
      />
      <SingleSelectGroup
        label="Situation professionnelle *"
        options={workStatusOptions}
        value={work?.status ?? null}
        onChange={(status) => setData((draft) => {
          if (draft.work?.status === status) return draft;
          return { ...draft, work: status === 'active' ? { status, schedule: null } : { status } };
        })}
      />
      {work?.status === 'active' && (
        <SingleSelectGroup
          label="Horaires de travail *"
          options={workScheduleOptions}
          value={work.schedule}
          onChange={(schedule) => setData((draft) => draft.work?.status === 'active'
            ? { ...draft, work: { status: 'active', schedule } }
            : draft)}
        />
      )}
    </OnboardingLayout>
  );
}

import { OnboardingLayout } from '@/features/onboarding/components/onboarding-layout';
import { OnboardingSummary } from '@/features/onboarding/components/onboarding-summary';
import { useOnboarding } from '@/features/onboarding/onboarding-context';

export default function SummaryScreen() {
  const { data, complete } = useOnboarding();

  return (
    <OnboardingLayout
      step="/onboarding/summary"
      title="Tout est prêt."
      subtitle={data.sleepRhythm?.mode === 'manual'
        ? 'Vos horaires habituels serviront de repères pour votre rythme de sommeil.'
        : 'Goododo apprendra progressivement votre rythme à partir de vos saisies quotidiennes.'}
      primary={{ label: 'Accéder à Goododo', onPress: complete }}>
      <OnboardingSummary data={data} />
    </OnboardingLayout>
  );
}

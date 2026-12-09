import { hasRequiredProfile, hasRequiredRoutine, type OnboardingData } from './onboarding-data';

const steps = [
  '/onboarding/welcome',
  '/onboarding/profile',
  '/onboarding/goal',
  '/onboarding/sleep-mode',
  '/onboarding/routine',
  '/onboarding/summary',
] as const;

export type OnboardingStep = (typeof steps)[number];

export function getOnboardingSteps({ sleepRhythm }: OnboardingData): readonly OnboardingStep[] {
  return sleepRhythm?.mode === 'manual' ? steps : steps.filter((step) => step !== '/onboarding/routine');
}

export function getStepRedirect(step: OnboardingStep, data: OnboardingData) {
  if (step === '/onboarding/welcome' || step === '/onboarding/profile') return null;
  if (!hasRequiredProfile(data)) return '/onboarding/profile';

  const { sleepRhythm } = data;

  if (step === '/onboarding/routine' && sleepRhythm?.mode !== 'manual') return '/onboarding/sleep-mode';
  if (step === '/onboarding/summary') {
    if (!sleepRhythm) return '/onboarding/sleep-mode';
    if (sleepRhythm.mode === 'manual' && !hasRequiredRoutine(sleepRhythm)) return '/onboarding/routine';
  }

  return null;
}

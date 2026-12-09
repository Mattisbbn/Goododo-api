import { createContext, use, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';

import type { OnboardingData } from './onboarding-data';

const initialData: OnboardingData = {
  ageRange: null,
  work: null,
  goals: [],
  sleepRhythm: null,
};

const OnboardingContext = createContext<{
  data: OnboardingData;
  setData: Dispatch<SetStateAction<OnboardingData>>;
  completed: boolean;
  complete: () => void;
  reset: () => void;
} | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(initialData);
  const [completed, setCompleted] = useState(false);

  function reset() {
    setData(initialData);
    setCompleted(false);
  }

  return (
    <OnboardingContext value={{ data, setData, completed, complete: () => setCompleted(true), reset }}>
      {children}
    </OnboardingContext>
  );
}

export function useOnboarding() {
  const context = use(OnboardingContext);
  if (!context) throw new Error('OnboardingProvider is required');
  return context;
}

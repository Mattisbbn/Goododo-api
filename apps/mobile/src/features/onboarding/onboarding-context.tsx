import { createContext, use, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';

import { localStorage } from './local-storage';
import { defaultConsent, type Consent, type NightNote, type OnboardingData } from './onboarding-data';

const initialData: OnboardingData = { age: null, gender: null, answers: {} };
type LocalData = { profile: OnboardingData | null; consent: Consent; notes: NightNote[] };

const initialLocalData: LocalData = { profile: null, consent: defaultConsent, notes: [] };
const OnboardingContext = createContext<{
  data: OnboardingData;
  setData: Dispatch<SetStateAction<OnboardingData>>;
  completed: boolean;
  ready: boolean;
  loadError: boolean;
  retry: () => void;
  busy: boolean;
  consent: Consent;
  notes: NightNote[];
  complete: (consent: Consent) => Promise<void>;
  saveNote: (note: NightNote) => Promise<void>;
  reset: () => Promise<void>;
} | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(initialData);
  const [saved, setSaved] = useState(initialLocalData);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    let active = true;
    async function read() {
      try {
        const value = await localStorage.read();
        const loaded: LocalData = value ? JSON.parse(value) : initialLocalData;
        if (!active) return;
        setSaved(loaded);
        setData(loaded.profile ?? initialData);
        setLoadError(false);
        setReady(true);
      } catch {
        if (active) setLoadError(true);
      }
    }
    void read();
    return () => { active = false; };
  }, [attempt]);

  async function persist(next: LocalData) {
    if (saving.current) throw new Error('Une sauvegarde est déjà en cours.');
    saving.current = true;
    setBusy(true);
    try {
      await localStorage.write(JSON.stringify(next));
      setSaved(next);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <OnboardingContext value={{
    data, setData, completed: saved.profile !== null, ready, loadError, busy,
    retry: () => setAttempt(value => value + 1),
    consent: saved.consent,
    notes: saved.notes,
    complete: consent => persist({ ...saved, profile: data, consent }),
    saveNote: note => persist({ ...saved, notes: [note, ...saved.notes.filter(item => item.id !== note.id)] }),
    reset: async () => {
      await persist({ ...initialLocalData, notes: saved.notes });
      setData(initialData);
    },
  }}>{children}</OnboardingContext>;
}

export function useOnboarding() {
  const context = use(OnboardingContext);
  if (!context) throw new Error('OnboardingProvider is required');
  return context;
}

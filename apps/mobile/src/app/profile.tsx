import { router } from 'expo-router';
import { useState } from 'react';

import { Action, Copy, Heading, Panel, Screen } from '@/features/design/components';
import { GoododoTabs } from '@/features/journal/tabs';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { questions } from '@/features/onboarding/onboarding-data';
import { getSleeperProfile } from '@/features/onboarding/sleeper-profile';

export default function ProfileRoute() {
  const { data, reset, busy } = useOnboarding();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(false);
  const sleeper = getSleeperProfile(data);

  async function resetProfile() {
    try {
      await reset();
    } catch {
      setError(true);
    }
  }

  return <Screen tabs={<GoododoTabs current="Moi" />}>
    <Heading kicker="GOODODO" title="Moi" />
    <Panel>
      <Copy variant="card">Mon profil</Copy>
      <Copy variant="label">{sleeper.title}</Copy>
      <Copy tone="muted">{sleeper.description}</Copy>
      <Copy tone="muted">{[data.age, data.gender].filter(Boolean).join(' · ')}</Copy>
      {questions.map(question => {
        const answers = data.answers[question.id];
        if (!answers?.length) return null;
        return <Copy key={question.id} tone="muted">{answers.join(' · ')}</Copy>;
      })}
    </Panel>
    <Action label="Mes données" variant="secondary" onPress={() => router.push('/data-settings')} />
    <Action label="Connexion" variant="secondary" onPress={() => router.push('/auth')} />
    {confirm ? <Panel>
      <Copy variant="card">Réinitialiser ton profil ?</Copy>
      <Copy tone="muted">Tes réponses et tes préférences seront effacées.</Copy>
      <Action label="Réinitialiser" disabled={busy} onPress={() => void resetProfile()} />
      <Action label="Annuler" variant="text" onPress={() => setConfirm(false)} />
      {error && <Copy accessibilityRole="alert" tone="danger">Impossible de réinitialiser ton profil.</Copy>}
    </Panel> : <Action label="Réinitialiser mon profil" variant="text" onPress={() => setConfirm(true)} />}
  </Screen>;
}

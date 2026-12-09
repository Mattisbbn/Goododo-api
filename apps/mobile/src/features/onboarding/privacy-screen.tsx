import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Action, Copy, Heading, Panel, Screen, Toggle, layout } from '@/features/design/components';
import { Pressable } from '@/features/design/pressable';

import { useOnboarding } from './onboarding-context';
import type { Consent } from './onboarding-data';

const choices: { id: keyof Consent; title: string; description: string }[] = [
  { id: 'nights', title: 'Mes nuits sur mon téléphone', description: 'Les notes et enregistrements restent sur ton téléphone.' },
  { id: 'reminders', title: 'Rappels doux', description: 'Coucher, sieste, bilan. Préférence gardée sur cet appareil.' },
  { id: 'statistics', title: 'Aider à mesurer l’impact', description: 'Statistiques anonymes : heures de sommeil récupérées.' },
  { id: 'offers', title: 'Offres de partenaires', description: 'Désactivé par défaut.' },
];

export function PrivacyScreen() {
  const { busy, consent, complete, completed } = useOnboarding();
  const [draft, setDraft] = useState(consent);
  const [error, setError] = useState(false);

  async function submit() {
    setError(false);
    try {
      await complete(draft);
      if (completed) router.dismissTo('/profile');
    } catch {
      setError(true);
    }
  }

  return <Screen onBack={() => router.back()} footer={<>
    <Action label="Valider mes choix" disabled={busy} onPress={() => void submit()} />
    <Action label="Lire la politique de confidentialité" variant="text" />
  </>}>
    <Heading kicker="TES DONNÉES" title="Tu choisis ce que tu partages."
      description="Tu peux changer tes choix plus tard dans Moi › Mes données." />
    {choices.map(({ id, title, description }) =>
      <Pressable key={id} accessibilityRole="switch" accessibilityLabel={title} accessibilityHint={description}
        accessibilityState={{ checked: draft[id], disabled: busy }} aria-checked={draft[id]}
        disabled={busy} onPress={() => setDraft(value => ({ ...value, [id]: !value[id] }))}>
      <Panel style={[layout.row, { paddingVertical: 6 }]}>
        <View style={layout.grow}>
          <Copy variant="label">{title}</Copy>
          <Copy tone="muted" variant="caption">{description}</Copy>
        </View>
        <Toggle value={draft[id]} />
      </Panel>
      </Pressable>)}
    {error && <Copy tone="danger" accessibilityRole="alert">Impossible d’enregistrer tes choix.</Copy>}
  </Screen>;
}

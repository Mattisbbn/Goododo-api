import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pressable } from '@/features/design/pressable';

import { Art } from '@/features/design/art';
import { Action, Chip, Copy, Panel, Screen, layout } from '@/features/design/components';
import { useDesign } from '@/features/design/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { acousticsAvailable, sessionStore, type SessionSummary } from '@/features/sleep-acoustics/acoustics-native';
import { recordingDate, timecode } from '@/features/sleep-acoustics/presentation';

import { dailyNoteId, energyLabels, moods, noteDate } from './journal-data';
import { GoododoTabs } from './tabs';

const dashboardDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', hour: 'numeric', minute: '2-digit' });

export function HomeScreen({ morning = false }: { morning?: boolean }) {
  const { light } = useDesign();
  const { consent, notes } = useOnboarding();
  const [lastCapture, setLastCapture] = useState<SessionSummary | null>(null);
  const [now, setNow] = useState(Date.now);
  const today = notes.find(note => note.id === dailyNoteId(now));
  const cardTone = light ? 'text' : 'onViolet';

  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    if (!morning || !acousticsAvailable) return;
    let active = true;
    void sessionStore.history().then(sessions => {
      if (active) setLastCapture(sessions[0] ?? null);
    }, () => { if (active) setLastCapture(null); });
    return () => { active = false; };
  }, [morning]));

  return <Screen contentStyle={styles.content} tabs={<GoododoTabs current={morning ? 'Journal' : 'Accueil'} />}>
    <View style={layout.row}>
      <View style={layout.grow}>
        <Copy variant="eyebrow" tone="subtle">{dashboardDate.format(now).toLocaleUpperCase('fr-FR')}</Copy>
        <Copy variant="title" accessibilityRole="header">{morning ? 'Bonjour' : 'Bonsoir'}</Copy>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Moi" onPress={() => router.navigate('/profile')}>
        <Art name="avatar" />
      </Pressable>
    </View>
    {morning ? <>
      <Chip label={today ? 'Nuit notée' : 'Ton journal de sommeil'} />
      <Panel highlighted>
        <Copy variant="eyebrow" tone={cardTone}>TA NUIT</Copy>
        <Copy variant="heading" tone={cardTone}>Ta nuit, en 10 secondes ?</Copy>
        <Copy tone={cardTone}>Un visage, ton énergie, et c’est noté. Même si tu as dormi en deux fois.</Copy>
        <Action label={today ? 'Modifier ma note' : 'Noter ma nuit'} disabled={!consent.nights}
          onPress={() => router.push('/rate-night')} />
      </Panel>
      {!consent.nights && <Action label="Gérer mes données" variant="text" onPress={() => router.push('/data-settings')} />}
      {lastCapture && <Pressable accessibilityRole="button" onPress={() => router.push({
        pathname: '/sleep-history/[id]', params: { id: lastCapture.id },
      })}>
        <Panel>
          <Copy variant="eyebrow" tone="accent">DERNIER ENREGISTREMENT</Copy>
          <Copy variant="card">{recordingDate(lastCapture)} · {timecode(lastCapture.duration)}</Copy>
          <Copy tone="muted">Voir ta nuit en sons</Copy>
        </Panel>
      </Pressable>}
      {notes.map(note => <Panel key={note.id}>
        <Copy variant="eyebrow" tone="accent">{noteDate.format(note.date).toLocaleUpperCase('fr-FR')}</Copy>
        <Copy variant="card">{moods[note.mood - 1].label}{note.pattern ? ` · ${note.pattern}` : ''}</Copy>
        {note.energy !== null && <Copy tone="muted">Énergie · {energyLabels[note.energy - 1]}</Copy>}
        {note.tags.length > 0 && <Copy tone="muted">{note.tags.join(' · ')}</Copy>}
      </Panel>)}
      <Action label="Historique des enregistrements" variant="text" onPress={() => router.push('/sleep-history')} />
    </> : <>
      <Chip label="Ton espace sommeil" />
      <Panel>
        <Copy variant="eyebrow" tone="accent">CE SOIR · TA FENÊTRE DE SOMMEIL</Copy>
        <Copy variant="card">Prépare ta nuit</Copy>
        <Copy tone="muted">Retrouve tes notes et les enregistrements de tes nuits dans ton journal.</Copy>
      </Panel>
      <Panel>
        <Copy variant="eyebrow" tone="accent">CONSEIL DU JOUR</Copy>
        <Copy variant="card">Une pause loin des écrans</Copy>
        <Copy tone="muted">Prends un moment au calme avant de te coucher.</Copy>
      </Panel>
      <Action label="Ajouter mon planning de garde" variant="secondary" />
      <Action label="Écouter ma nuit" disabled={!consent.nights}
        onPress={() => router.push('/sleep-acoustics')} />
    </>}
  </Screen>;
}

const styles = StyleSheet.create({ content: { gap: 14 } });

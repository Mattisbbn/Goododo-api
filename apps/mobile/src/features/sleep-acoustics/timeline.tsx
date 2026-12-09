import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/features/design/pressable';

import { Art, type ArtName } from '@/features/design/art';
import { Action, Copy, Panel, layout } from '@/features/design/components';
import { radius, spacing, useDesign } from '@/features/design/theme';

import { sessionStore } from './acoustics-native';
import { categoryLabels } from './classification';
import { timecode, type Palette } from './presentation';
import { playbackRange, soundMoments, type SoundMoment } from './sound-moments';
import { errorMessage } from './use-acoustic-session';

const icons: Record<SoundMoment['category'], ArtName> = {
  breathing: 'noise',
  snoring: 'noise',
  cough: 'noise',
  speech: 'speech',
  movement: 'noise',
  environment: 'noise',
  unknown: 'noise',
  peak: 'noise',
};

const markerSize = 44;
const trackInset = markerSize / 2;

function momentLabel(moment: SoundMoment) {
  return moment.category === 'peak' ? 'Pic de bruit' : categoryLabels[moment.category];
}

function timelineMarkers(moments: SoundMoment[], scale: number) {
  const markers: { at: number; first: number; last: number }[] = [];
  moments.forEach((moment, index) => {
    const at = trackInset + moment.start * scale;
    const previous = markers[markers.length - 1];
    if (previous && at - previous.at < markerSize) {
      previous.last = index;
    } else {
      markers.push({ at, first: index, last: index });
    }
  });
  return markers;
}

export function Control({ title, label, onPress, colors, disabled }: {
  title: string;
  label?: string;
  onPress: () => void;
  colors: Palette;
  disabled?: boolean;
}) {
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    style={[styles.control, {
      borderColor: colors.line,
      backgroundColor: colors.panel,
      opacity: disabled ? 0.48 : 1,
    }]}>
    <Text style={{ color: colors.text, fontSize: label ? 22 : 14, fontWeight: '600' }}>{title}</Text>
  </Pressable>;
}

type TimelineResult = { moments: SoundMoment[] } | { error: string };

export function Timeline({ sessionId, duration, playback, colors, busy, onPlay, onStop }: {
  sessionId: string;
  duration: number;
  playback?: number | null;
  colors: Palette;
  busy: boolean;
  onPlay: (start: number, end: number) => void;
  onStop: () => void;
}) {
  const [result, setResult] = useState<TimelineResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const [playbackMode, setPlaybackMode] = useState<'clip' | 'full'>('full');
  const { colors: design } = useDesign();

  useEffect(() => {
    let active = true;
    void sessionStore.timeline(sessionId).then(
      data => { if (active) setResult({ moments: soundMoments(data, duration) }); },
      error => { if (active) setResult({ error: errorMessage(error) }); },
    );
    return () => { active = false; };
  }, [attempt, duration, sessionId]);

  const moments = result && 'moments' in result ? result.moments : null;
  const selected = moments?.[selectedIndex];
  const playing = playback != null;
  const trackWidth = Math.max(0, width - markerSize);
  const scale = trackWidth / duration;
  const markers = useMemo(() => moments && scale > 0 ? timelineMarkers(moments, scale) : [], [moments, scale]);
  const buckets = useMemo(() => {
    const step = duration / 12;
    return Array.from({ length: 12 }, (_, index) => {
      const start = index * step;
      const end = start + step;
      return moments?.reduce((seconds, moment) =>
        seconds + Math.max(0, Math.min(end, moment.end) - Math.max(start, moment.start)), 0) ?? 0;
    });
  }, [duration, moments]);
  const maxActivity = Math.max(1, ...buckets);

  function playMoment(moment: SoundMoment) {
    setPlaybackMode('clip');
    onPlay(...playbackRange(moment, duration));
  }

  function goTo(index: number) {
    const moment = moments?.[index];
    if (!moment || index === selectedIndex) return;
    setSelectedIndex(index);
    if (playing) playMoment(moment);
  }

  function toggleFullPlayback() {
    if (playing && playbackMode === 'full') {
      onStop();
    } else {
      setPlaybackMode('full');
      onPlay(0, duration);
    }
  }

  function retry() {
    setResult(null);
    setAttempt(value => value + 1);
  }

  return <>
    <Panel style={styles.panel}>
    <Copy variant="label" accessibilityRole="header">Ta nuit, heure par heure</Copy>
    {!result && <Text accessibilityLiveRegion="polite" style={{ color: colors.muted }}>Recherche des moments sonores…</Text>}
    {result && 'error' in result && <View style={styles.feedback}>
      <Text accessibilityRole="alert" style={{ color: colors.danger }}>{result.error}</Text>
      <Control colors={colors} title="Réessayer" disabled={busy} onPress={retry} />
    </View>}
    {moments?.length === 0 && <Text style={{ color: colors.muted }}>Aucun événement sonore ni pic de bruit détecté.</Text>}
    <View style={styles.bars} accessibilityLabel="Activité sonore détectée au fil de la nuit">
      {buckets.map((seconds, index) => <View key={index} style={[styles.bar, {
        height: 4 + 60 * seconds / maxActivity, backgroundColor: seconds ? design.violet : design.track,
      }]} />)}
    </View>
    <View style={[styles.track, { backgroundColor: colors.chart }]}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      <View style={[styles.baseline, { backgroundColor: colors.line }]} />
      {selected && scale > 0 && <View pointerEvents="none" style={[styles.interval, {
        left: trackInset + selected.start * scale,
        width: Math.max(2, (selected.end - selected.start) * scale),
        backgroundColor: colors.accent,
      }]} />}
      {playing && scale > 0 && <View pointerEvents="none" style={[styles.playhead, {
        left: trackInset + Math.min(duration, playback) * scale, backgroundColor: colors.text,
      }]} />}
      {moments && markers.map(({ at, first, last }) => {
        const active = selectedIndex >= first && selectedIndex <= last;
        const moment = moments[active ? selectedIndex : first];
        const count = last - first + 1;
        const target = active && selectedIndex < last ? selectedIndex + 1 : first;
        const label = [
          `${momentLabel(moment)} à ${timecode(moment.start)}`,
          count > 1 && `${count} moments proches sur la timeline`,
        ].filter(Boolean).join(', ');
        return <Pressable
          key={first}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: active, disabled: busy }}
          disabled={busy}
          onPress={() => goTo(target)}
          style={[styles.marker, { left: at - trackInset }]}>
          <View style={[styles.markerIcon, {
            backgroundColor: active ? colors.accent : colors.panel,
            borderColor: active ? colors.accent : colors.line,
          }]}>
            <Art name={icons[moment.category]} tintColor={active ? design.onLime : design.text} />
            {count > 1 && <Text allowFontScaling={false} style={[styles.markerCount, {
              color: active ? colors.onAccent : colors.text,
            }]}>{count > 99 ? '99+' : count}</Text>}

          </View>
        </Pressable>;
      })}
    </View>
    <View style={styles.times}>
      <Text style={{ color: colors.muted }}>00:00:00</Text>
      {playing && <Text style={[styles.numbers, { color: colors.text }]}>{timecode(playback)}</Text>}
      <Text style={[styles.numbers, { color: colors.muted }]}>{timecode(duration)}</Text>
    </View>
    <Copy variant="caption" tone="muted">Activité sonore détectée pendant l’enregistrement.</Copy>
    </Panel>
    <Panel style={styles.panel}>
    <Copy variant="label" accessibilityRole="header">Moments sonores</Copy>
    {moments?.length === 0 && <Copy variant="caption" tone="muted">Aucun extrait à sélectionner.</Copy>}
    {selected && moments && <View style={styles.navigator}>
      <Control colors={colors} title="‹" label="Moment précédent" disabled={busy || selectedIndex === 0}
        onPress={() => goTo(selectedIndex - 1)} />
      <View accessibilityLiveRegion="polite" style={styles.selection}>
        <View style={layout.row}>
          <Art name={icons[selected.category]} tintColor={design.text} />
          <Copy variant="card" style={styles.momentTitle}>{momentLabel(selected)}</Copy>
        </View>
        <Text style={[styles.numbers, { color: colors.muted }]}>
          {timecode(selected.start)} · {selectedIndex + 1} sur {moments.length}
        </Text>
      </View>
      <Control colors={colors} title="›" label="Moment suivant" disabled={busy || selectedIndex >= moments.length - 1}
        onPress={() => goTo(selectedIndex + 1)} />
    </View>}
    <View style={styles.actions}>
      {selected && <Action variant="secondary" disabled={busy}
        label={playing && playbackMode === 'clip' ? 'Arrêter l’extrait' : 'Écouter l’extrait'}
        onPress={() => playing && playbackMode === 'clip' ? onStop() : playMoment(selected)} />}
      <Action variant="text" disabled={busy}
        label={playing && playbackMode === 'full' ? 'Arrêter la lecture' : 'Réécouter toute la nuit'}
        onPress={toggleFullPlayback} />
    </View>
    </Panel>
  </>;
}

const styles = StyleSheet.create({
  panel: { padding: spacing.lg, gap: 10, borderRadius: radius.md },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 64, gap: 2 },
  bar: { flex: 1, borderRadius: 4 },
  feedback: { alignItems: 'flex-start', gap: 8 },
  track: { height: 66, borderRadius: 10, position: 'relative' },
  baseline: { position: 'absolute', top: 50, left: trackInset, right: trackInset, height: 2 },
  interval: { position: 'absolute', top: 49, height: 4, borderRadius: 2 },
  playhead: { position: 'absolute', top: 43, height: 16, width: 2 },
  marker: { position: 'absolute', top: 4, width: markerSize, height: markerSize, alignItems: 'center', justifyContent: 'center' },
  markerIcon: {
    width: 42, height: 34, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  markerCount: { fontSize: 10, fontWeight: '700' },
  times: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 },
  navigator: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selection: { flex: 1, alignItems: 'center', gap: 3 },
  momentTitle: { flexShrink: 1, textAlign: 'center' },
  numbers: { fontVariant: ['tabular-nums'] },
  actions: { gap: spacing.sm },
  control: { minWidth: 44, minHeight: 44, paddingHorizontal: 10, paddingVertical: 6,
    justifyContent: 'center', alignItems: 'center', borderRadius: 9, borderWidth: 1 },
});

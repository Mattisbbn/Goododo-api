import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { sessionStore } from './acoustics-native';
import { categoryLabels } from './classification';
import { timecode, type Palette } from './presentation';
import { playbackRange, soundMoments, type SoundMoment } from './sound-moments';
import { errorMessage } from './use-acoustic-session';

const icons: Record<SoundMoment['category'], string> = {
  breathing: '🍃',
  snoring: '💤',
  cough: '😷',
  speech: '🗣️',
  movement: '🛏️',
  environment: '🔔',
  unknown: '🔉',
  peak: '🔊',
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

export function Timeline({ duration, playback, colors, busy, onPlay, onStop }: {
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

  useEffect(() => {
    let active = true;
    void sessionStore.timeline().then(
      data => { if (active) setResult({ moments: soundMoments(data, duration) }); },
      error => { if (active) setResult({ error: errorMessage(error) }); },
    );
    return () => { active = false; };
  }, [attempt, duration]);

  const moments = result && 'moments' in result ? result.moments : null;
  const selected = moments?.[selectedIndex];
  const playing = playback != null;
  const trackWidth = Math.max(0, width - markerSize);
  const scale = trackWidth / duration;
  const markers = useMemo(() => moments && scale > 0 ? timelineMarkers(moments, scale) : [], [moments, scale]);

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

  return <View style={[styles.panel, { backgroundColor: colors.panel, borderColor: colors.line }]}>
    <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Moments sonores</Text>
    {!result && <Text accessibilityRole="status" style={{ color: colors.muted }}>Recherche des moments sonores…</Text>}
    {result && 'error' in result && <View style={styles.feedback}>
      <Text accessibilityRole="alert" style={{ color: colors.danger }}>{result.error}</Text>
      <Control colors={colors} title="Réessayer" disabled={busy} onPress={retry} />
    </View>}
    {moments?.length === 0 && <Text style={{ color: colors.muted }}>Aucun événement sonore ni pic de bruit détecté.</Text>}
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
          moment.hasPeak && 'pic de bruit',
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
            <Text allowFontScaling={false} style={styles.icon}>{icons[moment.category]}</Text>
            {count > 1 && <Text allowFontScaling={false} style={[styles.markerCount, {
              color: active ? colors.onAccent : colors.text,
            }]}>{count > 99 ? '99+' : count}</Text>}
            {moment.hasPeak && <View style={[styles.peakDot, {
              backgroundColor: colors.danger,
            }]} />}
          </View>
        </Pressable>;
      })}
    </View>
    <View style={styles.times}>
      <Text style={{ color: colors.muted }}>00:00:00</Text>
      {playing && <Text style={[styles.numbers, { color: colors.text }]}>{timecode(playback)}</Text>}
      <Text style={[styles.numbers, { color: colors.muted }]}>{timecode(duration)}</Text>
    </View>
    {selected && moments && <View style={styles.navigator}>
      <Control colors={colors} title="‹" label="Moment précédent" disabled={busy || selectedIndex === 0}
        onPress={() => goTo(selectedIndex - 1)} />
      <View accessibilityLiveRegion="polite" style={styles.selection}>
        <Text style={[styles.momentTitle, { color: colors.text }]}>
          {icons[selected.category]} {momentLabel(selected)}
        </Text>
        <Text style={[styles.numbers, { color: colors.muted }]}>
          {timecode(selected.start)} · {selectedIndex + 1} sur {moments.length}
        </Text>
        {selected.hasPeak && <Text style={{ color: colors.muted }}>🔊 Pic de bruit</Text>}
      </View>
      <Control colors={colors} title="›" label="Moment suivant" disabled={busy || selectedIndex >= moments.length - 1}
        onPress={() => goTo(selectedIndex + 1)} />
    </View>}
    <View style={styles.actions}>
      {selected && <Control colors={colors} disabled={busy}
        title={playing && playbackMode === 'clip' ? 'Arrêter l’extrait' : 'Écouter l’extrait'}
        onPress={() => playing && playbackMode === 'clip' ? onStop() : playMoment(selected)} />}
      <Control colors={colors} disabled={busy}
        title={playing && playbackMode === 'full' ? 'Arrêter la lecture' : 'Réécouter la session'}
        onPress={toggleFullPlayback} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  panel: { padding: 14, gap: 10, borderWidth: 1, borderRadius: 12 },
  heading: { fontSize: 20, fontWeight: '700' },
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
  icon: { fontSize: 16 },
  markerCount: { fontSize: 10, fontWeight: '700' },
  peakDot: { position: 'absolute', top: 3, right: 3, width: 5, height: 5, borderRadius: 3 },
  times: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 },
  navigator: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selection: { flex: 1, alignItems: 'center', gap: 3 },
  momentTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  numbers: { fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  control: { minWidth: 44, minHeight: 44, paddingHorizontal: 10, paddingVertical: 6,
    justifyContent: 'center', alignItems: 'center', borderRadius: 9, borderWidth: 1 },
});

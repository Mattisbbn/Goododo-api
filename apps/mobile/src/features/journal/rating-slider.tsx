import { selectionAsync } from 'expo-haptics';
import { useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { radius, useDesign } from '@/features/design/theme';
import type { Rating } from '@/features/sleep-acoustics/acoustics-native';

import { moods } from './journal-data';

export function RatingSlider({ label, labels, value, onChange, joined = false }: {
  label: string;
  labels: readonly string[];
  value: Rating | null;
  onChange: (value: Rating) => void;
  joined?: boolean;
}) {
  const { colors } = useDesign();
  const width = useRef(0);
  const current = useRef(value);

  function choose(index: number) {
    const next = moods[Math.max(0, Math.min(moods.length - 1, index))].value;
    if (next === current.current) return;
    current.current = next;
    onChange(next);
    void selectionAsync().catch(() => undefined);
  }

  function move({ nativeEvent }: GestureResponderEvent) {
    if (width.current > 0) choose(Math.floor(nativeEvent.locationX / width.current * moods.length));
  }

  return <View accessible accessibilityRole="adjustable" accessibilityLabel={label}
    accessibilityValue={{ min: 1, max: 5, now: value ?? undefined, text: value ? labels[value - 1] : 'Non renseigné' }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={({ nativeEvent }) => choose((current.current ?? 1) - 1 + (nativeEvent.actionName === 'increment' ? 1 : -1))}
    onLayout={({ nativeEvent }) => { width.current = nativeEvent.layout.width; }}
    onStartShouldSetResponder={() => true}
    onResponderGrant={move} onResponderMove={move}
    onResponderTerminationRequest={() => false} className="touch-none">
    <View pointerEvents="none" style={[styles.track, joined ? styles.joined : styles.separated]}>
      {moods.map(option => <View key={option.value} style={[styles.segment, {
        backgroundColor: value !== null && (joined ? option.value === value : option.value <= value)
          ? colors.lime : colors.track,
        borderLeftWidth: joined && option.value !== 1 ? StyleSheet.hairlineWidth : 0,
        borderColor: colors.strongLine,
      }, !joined && styles.block]} />)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', height: 48 },
  joined: { borderRadius: radius.md, overflow: 'hidden' },
  separated: { gap: 6 },
  segment: { flex: 1 },
  block: { borderRadius: radius.sm },
});

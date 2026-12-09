import { selectionAsync } from 'expo-haptics';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { Pressable } from '@/features/design/pressable';

import type { NightEvaluation, Rating } from './acoustics-native';
import { energyLabels, moodIcons, moodLabels, qualityLabels, ratingLevels, type Palette } from './presentation';

const emptyEvaluation: NightEvaluation = { sleepQuality: null, wakeMood: null, wakeEnergy: null, comment: null };

function RatingOptions({ label, labels, icons, value, disabled, colors, onChange }: {
  label: string;
  labels: string[];
  icons?: string[];
  value: Rating | null;
  disabled: boolean;
  colors: Palette;
  onChange: (value: Rating | null) => void;
}) {
  return <View style={styles.field}>
    <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choices}>
      {ratingLevels.map((level, index) => {
        const selected = value === level;
        return <Pressable key={level} accessibilityRole="radio" accessibilityLabel={labels[index]}
          accessibilityState={{ checked: selected, disabled }} disabled={disabled}
          onPress={() => onChange(selected ? null : level)}
          style={[styles.choice, icons && styles.moodChoice, {
            borderColor: selected ? colors.accent : colors.line,
            backgroundColor: selected ? colors.accent : colors.panel,
          }]}>
          <Text style={[icons ? styles.emoji : styles.choiceLabel, { color: selected ? colors.onAccent : colors.text }]}>
            {icons?.[index] ?? labels[index]}
          </Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

function EnergySlider({ value, colors, disabled, onChange }: {
  value: Rating | null;
  colors: Palette;
  disabled: boolean;
  onChange: (value: Rating | null) => void;
}) {
  const width = useRef(0);
  const touch = useRef({ x: 0, y: 0, left: 0, level: value });

  function selectAt(x: number, previous: Rating | null) {
    if (width.current <= 0) return previous;
    const level = ratingLevels[Math.min(4, Math.max(0, Math.floor(x * 5 / width.current)))];
    if (level !== previous) {
      onChange(level);
      void selectionAsync().catch(() => {});
    }
    return level;
  }

  function move(pageX: number) {
    const gesture = touch.current;
    gesture.level = selectAt(pageX - gesture.left, gesture.level);
  }

  return <View style={styles.field}>
    <View style={styles.energyHeading}>
      <Text style={[styles.label, { color: colors.text }]}>Énergie au réveil</Text>
      {value !== null && <Pressable accessibilityRole="button" accessibilityLabel="Effacer l’énergie"
        disabled={disabled} onPress={() => onChange(null)} hitSlop={10}>
        <Text style={{ color: colors.accent }}>Effacer</Text>
      </Pressable>}
    </View>
    <View onLayout={({ nativeEvent }) => { width.current = nativeEvent.layout.width; }}
      onTouchStart={({ nativeEvent: { pageX, pageY, locationX } }) => {
        touch.current = { x: pageX, y: pageY, left: pageX - locationX, level: value };
      }}
      onMoveShouldSetResponderCapture={({ nativeEvent: { pageX, pageY } }) => {
        const dx = Math.abs(pageX - touch.current.x);
        return !disabled && dx > 6 && dx > Math.abs(pageY - touch.current.y);
      }}
      onResponderGrant={({ nativeEvent }) => move(nativeEvent.pageX)}
      onResponderMove={({ nativeEvent }) => move(nativeEvent.pageX)}>
      <Pressable accessibilityRole="adjustable" accessibilityLabel="Énergie au réveil"
        accessibilityState={{ disabled }} disabled={disabled}
        accessibilityValue={{ min: 1, max: 5, now: value ?? undefined,
          text: value ? `${value} sur 5, ${energyLabels[value - 1]}` : 'Non renseignée' }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (disabled) return;
          const index = value === null ? (nativeEvent.actionName === 'increment' ? 0 : 4)
            : Math.min(4, Math.max(0, value - 1 + (nativeEvent.actionName === 'increment' ? 1 : -1)));
          selectAt((index + 0.5) * width.current / 5, value);
        }}
        onPress={({ nativeEvent }) => selectAt(nativeEvent.locationX, value)}>
        <View pointerEvents="none" style={styles.ticks}>
          <View style={[styles.track, { backgroundColor: colors.line }]} />
          {ratingLevels.map(level => <View key={level} style={styles.tick}>
            <View style={[styles.dot, { backgroundColor: colors.muted },
              level === value && [styles.thumb, { backgroundColor: colors.accent }]]} />
            <Text style={{ color: level === value ? colors.accent : colors.muted,
              fontWeight: level === value ? '700' : '400' }}>{level}</Text>
          </View>)}
        </View>
      </Pressable>
    </View>
    <View style={styles.ends}>
      <Text style={{ color: colors.muted }}>Épuisé</Text>
      <Text style={{ color: colors.muted }}>Plein d’énergie</Text>
    </View>
  </View>;
}

export function NightEvaluationForm({ evaluation, onSave, colors, disabled }: {
  evaluation: NightEvaluation | null;
  onSave: (evaluation: NightEvaluation) => Promise<void>;
  colors: Palette;
  disabled: boolean;
}) {
  const initial = evaluation ?? emptyEvaluation;
  const [edits, setEdits] = useState<Partial<NightEvaluation>>({});
  const [commentOpen, setCommentOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const value = { ...initial, ...edits };
  const normalized = { ...value, comment: value.comment?.trim() || null };
  const changed = normalized.sleepQuality !== initial.sleepQuality || normalized.wakeMood !== initial.wakeMood ||
    normalized.wakeEnergy !== initial.wakeEnergy || normalized.comment !== initial.comment;
  const locked = disabled || saving;

  async function save() {
    setSaving(true);
    setError(false);
    try {
      await onSave(normalized);
      setEdits({});
      setCommentOpen(false);
      Keyboard.dismiss();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return <View style={[styles.panel, { backgroundColor: colors.panel, borderColor: colors.line }]}>
    <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Évaluer ma nuit</Text>
    <RatingOptions label="Qualité du sommeil" labels={qualityLabels} value={value.sleepQuality} colors={colors}
      disabled={locked} onChange={sleepQuality => setEdits(previous => ({ ...previous, sleepQuality }))} />
    <RatingOptions label="Humeur au réveil" labels={moodLabels} icons={moodIcons} value={value.wakeMood} colors={colors}
      disabled={locked} onChange={wakeMood => setEdits(previous => ({ ...previous, wakeMood }))} />
    <EnergySlider value={value.wakeEnergy} colors={colors} disabled={locked}
      onChange={wakeEnergy => setEdits(previous => ({ ...previous, wakeEnergy }))} />
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: commentOpen, disabled: locked }}
      disabled={locked} style={styles.textButton} onPress={() => setCommentOpen(open => !open)}>
      <Text style={[styles.label, { color: colors.accent }]}>
        {commentOpen ? 'Masquer le commentaire' : value.comment ? 'Modifier le commentaire' : 'Ajouter un commentaire'}
      </Text>
    </Pressable>
    {commentOpen && <TextInput accessibilityLabel="Commentaire facultatif" placeholder="Commentaire facultatif"
      placeholderTextColor={colors.muted} editable={!locked} multiline
      value={value.comment ?? ''} onChangeText={comment => setEdits(previous => ({ ...previous, comment }))}
      style={[styles.comment, { color: colors.text, borderColor: colors.line }]} />}
    {error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>Impossible d’enregistrer l’évaluation.</Text>}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: locked || !changed, busy: saving }}
      disabled={locked || !changed} onPress={() => void save()}
      style={[styles.save, { backgroundColor: colors.accent, opacity: locked || !changed ? 0.55 : 1 }]}>
      <Text accessibilityLiveRegion="polite" style={[styles.label, { color: colors.onAccent }]}>
        {saving ? 'Enregistrement…' : !changed && evaluation ? 'Évaluation enregistrée' : 'Enregistrer l’évaluation'}
      </Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  panel: { padding: 14, gap: 12, borderWidth: 1, borderRadius: 12 },
  heading: { fontSize: 20, fontWeight: '700' },
  label: { fontWeight: '600' },
  field: { gap: 4 },
  energyHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { minHeight: 44, paddingHorizontal: 9, paddingVertical: 5, borderWidth: 1, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center' },
  choiceLabel: { fontWeight: '600' },
  moodChoice: { flexGrow: 1, minWidth: 44 },
  emoji: { fontSize: 24 },
  ticks: { minHeight: 44, flexDirection: 'row' },
  track: { position: 'absolute', top: 12, left: '10%', right: '10%', height: 2 },
  tick: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', gap: 3, paddingTop: 7 },
  dot: { width: 8, height: 8, borderRadius: 4, marginVertical: 2 },
  thumb: { width: 14, height: 14, borderRadius: 7, marginVertical: -1 },
  ends: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 4 },
  textButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  comment: { minHeight: 70, borderWidth: 1, borderRadius: 9, padding: 10, textAlignVertical: 'top' },
  save: { minHeight: 44, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6,
    alignItems: 'center', justifyContent: 'center' },
});

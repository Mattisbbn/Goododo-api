import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatTime } from '../onboarding-data';
import { useOnboardingColors } from './onboarding-button';
import { OnboardingFooter } from './onboarding-layout';

type TimeFieldProps = {
  label: string;
  value: number | null;
  defaultValue: number;
  onChange: (value: number) => void;
};

export function TimeField({ label, value, defaultValue, onChange }: TimeFieldProps) {
  const [open, setOpen] = useState(false);
  const { foreground } = useOnboardingColors();
  const displayValue = value === null ? 'Choisir une heure' : formatTime(value);

  return (
    <View style={styles.field}>
      <Text style={{ color: foreground, fontWeight: '600' }}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${displayValue}`}
        onPress={() => setOpen(true)}
        style={[styles.trigger, { borderColor: foreground }]}>
        <Text style={{ color: foreground }}>{displayValue}</Text>
      </Pressable>
      {open && (
        <TimePicker
          label={label}
          initialValue={value ?? defaultValue}
          onCancel={() => setOpen(false)}
          onConfirm={(time) => {
            onChange(time);
            setOpen(false);
          }}
        />
      )}
    </View>
  );
}

function TimePicker({ label, initialValue, onCancel, onConfirm }: {
  label: string;
  initialValue: number;
  onCancel: () => void;
  onConfirm: (value: number) => void;
}) {
  const initialHour = Math.floor(initialValue / 60);
  const initialMinute = initialValue % 60;
  const [hour, setHour] = useState(initialHour);
  const [minute, setMinute] = useState(initialMinute);
  const { background, foreground } = useOnboardingColors();

  return (
    <Modal animationType="none" onRequestClose={onCancel}>
      <SafeAreaView style={[styles.modal, { backgroundColor: background }]} accessibilityViewIsModal>
        <Text accessibilityRole="header" style={[styles.heading, { color: foreground }]}>{label}</Text>
        <View style={styles.columns}>
          <TimeColumn label="Heures" count={24} initial={initialHour} value={hour} onChange={setHour} />
          <TimeColumn label="Minutes" count={60} initial={initialMinute} value={minute} onChange={setMinute} />
        </View>
        <OnboardingFooter
          primary={{ label: 'Valider', onPress: () => onConfirm(hour * 60 + minute) }}
          secondary={{ label: 'Annuler', onPress: onCancel }}
        />
      </SafeAreaView>
    </Modal>
  );
}

function TimeColumn({ label, count, initial, value, onChange }: {
  label: string;
  count: number;
  initial: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const { foreground } = useOnboardingColors();
  const { fontScale } = useWindowDimensions();
  const rowHeight = Math.max(48, 24 * fontScale);

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.column}>
      <Text style={{ color: foreground, fontWeight: '600' }}>{label}</Text>
      <ScrollView
        ref={list}
        style={{ borderWidth: 1, borderColor: foreground }}
        onContentSizeChange={() => list.current?.scrollTo({
          y: Math.max(0, initial - 1) * rowHeight,
          animated: false,
        })}>
        {Array.from({ length: count }, (_, number) => {
          const text = String(number).padStart(2, '0');
          const selected = number === value;

          return (
            <Pressable
              key={number}
              accessibilityRole="radio"
              accessibilityLabel={text}
              aria-checked={selected}
              onPress={() => onChange(number)}
              style={[
                styles.timeOption,
                { height: rowHeight },
                selected && { borderWidth: 2, borderColor: foreground },
              ]}>
              <Text style={{ color: foreground, fontWeight: selected ? '700' : '400' }}>{text}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  trigger: { borderWidth: 1, minHeight: 44, padding: 12, justifyContent: 'center' },
  modal: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', justifyContent: 'center' },
  heading: { padding: 24, fontSize: 20, fontWeight: '600' },
  columns: { flex: 1, maxHeight: 300, flexDirection: 'row', gap: 12, paddingHorizontal: 24 },
  column: { flex: 1, gap: 8 },
  timeOption: { alignItems: 'center', justifyContent: 'center' },
});

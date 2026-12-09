import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useOnboardingColors } from './onboarding-button';

type Option<Value extends string> = { value: Value; label: string; description?: string };

export function SelectableOption({ label, description, selected, onPress, role = 'radio' }: {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'checkbox';
}) {
  const { foreground } = useOnboardingColors();

  return (
    <Pressable
      accessibilityRole={role}
      aria-checked={selected}
      accessibilityLabel={description ? `${label}. ${description}` : label}
      onPress={onPress}
      style={[
        styles.option,
        { borderColor: foreground },
        selected && styles.selected,
      ]}>
      <Text style={{ color: foreground, fontWeight: selected || description ? '700' : '400' }}>
        {role === 'checkbox' && (selected ? '☑ ' : '☐ ')}{label}
      </Text>
      {description && <Text style={{ color: foreground }}>{description}</Text>}
    </Pressable>
  );
}

type SelectProps<Value extends string> = {
  label?: string;
  options: readonly Option<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
};

export function SingleSelectGroup<Value extends string>({ label, options, value, onChange }: SelectProps<Value>) {
  const { foreground } = useOnboardingColors();

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {label && <Text style={{ color: foreground, fontWeight: '600' }}>{label}</Text>}
      {options.map((option) => (
        <SelectableOption
          key={option.value}
          label={option.label}
          description={option.description}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

export function SelectField<Value extends string>({ label, options, value, onChange }: SelectProps<Value> & {
  label: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const { foreground } = useOnboardingColors();
  const selectedLabel = options.find((option) => option.value === value)?.label ?? 'Sélectionner';

  return (
    <View style={styles.group}>
      <Text style={{ color: foreground, fontWeight: '600' }}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${selectedLabel}`}
        aria-expanded={expanded}
        onPress={() => setExpanded((open) => !open)}
        style={[styles.option, styles.trigger, { borderColor: foreground }]}>
        <Text style={{ color: foreground, flexShrink: 1 }}>{selectedLabel}</Text>
        <Text style={{ color: foreground }}>{expanded ? '▴' : '▾'}</Text>
      </Pressable>
      {expanded && (
        <SingleSelectGroup
          options={options}
          value={value}
          onChange={(option) => {
            onChange(option);
            setExpanded(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  option: { minHeight: 44, borderWidth: 1, padding: 12, gap: 4, justifyContent: 'center' },
  selected: { borderWidth: 2, padding: 11 },
  trigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});

import { Pressable, StyleSheet, Text, useColorScheme } from 'react-native';

export function useOnboardingColors() {
  const dark = useColorScheme() === 'dark';
  return { background: dark ? 'black' : 'white', foreground: dark ? 'white' : 'black' };
}

export type OnboardingAction = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function OnboardingButton({ label, onPress, disabled, outlined = false }: OnboardingAction & {
  outlined?: boolean;
}) {
  const { foreground } = useOnboardingColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        outlined && { borderWidth: 1, borderColor: foreground },
        (disabled || pressed) && styles.dimmed,
      ]}>
      <Text style={{ color: foreground, fontWeight: outlined ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, padding: 10, alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.45 },
});

import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import {
  ScrollView, StyleSheet, Text, View,
  type StyleProp, type TextProps, type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Art } from './art';
import { Pressable } from './pressable';
import { radius, spacing, type, useDesign } from './theme';

type Tone = 'text' | 'muted' | 'accent' | 'subtle' | 'danger' | 'onLime' | 'onViolet';

export function Copy({ variant = 'body', tone = 'text', style, ...props }: TextProps & {
  variant?: keyof typeof type;
  tone?: Tone;
}) {
  const { colors } = useDesign();
  return <Text {...props} style={[type[variant], { color: colors[tone], includeFontPadding: false }, style]} />;
}

export function Heading({ kicker, title, description, centered = false }: {
  kicker?: string;
  title: string;
  description?: string;
  centered?: boolean;
}) {
  const align = centered ? styles.center : undefined;
  return <View style={styles.heading}>
    {kicker && <Copy variant="eyebrow" tone="accent" style={align}>{kicker}</Copy>}
    <Copy variant="title" accessibilityRole="header" style={align}>{title}</Copy>
    {description && <Copy tone="muted" style={align}>{description}</Copy>}
  </View>;
}

export function Action({ label, onPress, variant = 'primary', disabled = false, style, leading }: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  leading?: ReactNode;
}) {
  const { colors } = useDesign();
  const primary = variant === 'primary';
  const inactive = disabled || !onPress;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={inactive} accessibilityState={{ disabled: inactive }}
    onPress={onPress} style={({ pressed }) => [styles.button, {
      backgroundColor: primary ? disabled ? colors.raised : pressed ? colors.limePressed : colors.lime
        : pressed ? colors.raised : 'transparent',
      borderColor: variant === 'secondary' ? colors.strongLine : 'transparent',
    }, style]}>
    {leading}
    <Copy variant="button" tone={disabled ? 'subtle' : primary ? 'onLime' : variant === 'text' ? 'accent' : 'text'}
      style={styles.buttonLabel}>{label}</Copy>
  </Pressable>;
}

export function Screen({ children, footer, tabs, onBack, onSkip, close, contentStyle, scrollFooter }: {
  children: ReactNode;
  footer?: ReactNode;
  tabs?: ReactNode;
  onBack?: () => void;
  onSkip?: () => void;
  close?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  scrollFooter?: boolean;
}) {
  const { colors, light } = useDesign();
  const insets = useSafeAreaInsets();
  const footerView = footer && <View style={[styles.footer, scrollFooter && styles.scrollFooter]}>{footer}</View>;
  return <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={[styles.page, { backgroundColor: colors.background }]}>
    <StatusBar style={light ? 'dark' : 'light'} />
    <View style={[styles.column, { paddingTop: Math.max(0, 24 - insets.top) }]}>
      {(onBack || onSkip) && <View style={styles.toolbar}>
        {onBack && <Pressable accessibilityRole="button" accessibilityLabel={close ? 'Fermer' : 'Retour'}
          onPress={onBack} style={({ pressed }) => [styles.back, pressed && { backgroundColor: colors.raised }]}>
          <Art name={close ? light ? 'close-light' : 'close' : light ? 'back-light' : 'back'} />
        </Pressable>}
        {onSkip && <Pressable accessibilityRole="button" onPress={onSkip} style={styles.skip}>
          <Copy variant="label" tone="muted">Passer</Copy>
        </Pressable>}
      </View>}
      <ScrollView style={styles.page} keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, contentStyle]}>
        {children}
        {scrollFooter && footerView}
      </ScrollView>
      {!scrollFooter && footerView}
      {tabs}
    </View>
  </SafeAreaView>;
}

export function Panel({ children, style, highlighted = false }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  highlighted?: boolean;
}) {
  const { colors } = useDesign();
  return <View style={[styles.panel, {
    backgroundColor: highlighted ? colors.violet : colors.surface,
    borderColor: highlighted ? colors.violet : colors.line,
  }, highlighted && styles.highlighted, style]}>{children}</View>;
}

export function Chip({ label, selected = false, onPress }: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { colors } = useDesign();
  const chipStyle = [styles.chip, { backgroundColor: selected ? colors.pink : colors.raised,
    borderColor: selected ? colors.pink : colors.line }];
  const value = <Copy variant="label" tone={selected ? 'onLime' : 'text'}>{label}</Copy>;
  if (!onPress) return <View style={chipStyle}>{value}</View>;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [chipStyle, pressed && styles.pressed]}>{value}</Pressable>;
}

export function Option({ title, description, selected, onPress, multiple }: {
  title: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  multiple?: boolean;
}) {
  const { colors } = useDesign();
  return <Pressable accessibilityRole={multiple ? 'checkbox' : 'radio'} accessibilityState={{ checked: selected }}
    aria-checked={selected} onPress={onPress} style={({ pressed }) => [styles.option, {
      backgroundColor: selected ? colors.violet : colors.surface,
      borderColor: selected ? colors.violet : colors.line,
    }, pressed && styles.pressed]}>
    <View style={styles.optionText}>
      <Copy variant="label" tone={selected ? 'onViolet' : 'text'}>{title}</Copy>
      {description && <Copy variant="caption" tone={selected ? 'onViolet' : 'muted'}>{description}</Copy>}
    </View>
    <View style={[styles.optionMark, { backgroundColor: selected ? colors.lime : 'transparent',
      borderColor: selected ? colors.lime : colors.strongLine }]}>{selected && <Art name="check" />}</View>
  </Pressable>;
}

export function Progress({ step, total }: { step: number; total: number }) {
  const { colors } = useDesign();
  return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: step }} style={styles.progress}>
    {Array.from({ length: total }, (_, index) => <View key={index}
      style={[styles.progressPart, { backgroundColor: index < step ? colors.lime : colors.track }]} />)}
  </View>;
}

export function Toggle({ value }: { value: boolean }) {
  const { colors } = useDesign();
  return <View style={[styles.toggle, {
      backgroundColor: value ? colors.lime : colors.track, alignItems: value ? 'flex-end' : 'flex-start',
    }]}><View style={[styles.thumb, { backgroundColor: value ? colors.onLime : colors.muted }]} /></View>;
}

export const layout = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  group: { gap: 10 },
  center: { alignItems: 'center', justifyContent: 'center' },
});

const styles = StyleSheet.create({
  page: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  toolbar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  back: { height: 48, width: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  skip: { marginLeft: 'auto', minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.md },
  content: { flexGrow: 1, paddingTop: spacing.sm, paddingHorizontal: spacing.screen, paddingBottom: spacing.md, gap: spacing.lg },
  footer: { paddingTop: spacing.md, paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.xs },
  scrollFooter: { paddingTop: 0, paddingHorizontal: 0 },
  heading: { gap: spacing.md },
  center: { textAlign: 'center' },
  buttonLabel: { textAlign: 'center', flexShrink: 1 },
  button: { minHeight: 56, borderRadius: radius.pill, borderWidth: 1.5, flexDirection: 'row', gap: 10,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  panel: { padding: 14.5, borderWidth: 1.5, borderRadius: radius.lg, borderCurve: 'continuous', gap: spacing.sm },
  highlighted: { padding: 18.5, gap: spacing.md },
  chip: { minHeight: 40, borderWidth: 1.5, borderRadius: radius.pill, justifyContent: 'center',
    paddingHorizontal: 14.5, paddingVertical: spacing.xs, alignSelf: 'flex-start' },
  option: { minHeight: 56, borderWidth: 1.5, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14.5,
    flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  optionText: { flex: 1, gap: spacing.xs },
  optionMark: { width: 24, height: 24, borderRadius: radius.pill, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: spacing.xs },
  progressPart: { flex: 1, height: 6, borderRadius: radius.pill },
  toggle: { width: 52, height: 32, padding: 4, borderRadius: radius.pill, justifyContent: 'center' },
  thumb: { height: 24, width: 24, borderRadius: radius.pill },
  pressed: { opacity: 0.78 },
});

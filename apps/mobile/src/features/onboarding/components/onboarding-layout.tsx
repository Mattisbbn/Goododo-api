import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useOnboarding } from '../onboarding-context';
import { getOnboardingSteps, getStepRedirect, type OnboardingStep } from '../onboarding-navigation';
import { OnboardingButton, useOnboardingColors, type OnboardingAction } from './onboarding-button';

type ProgressProps = { current: number; total: number };

function OnboardingProgress({ current, total }: ProgressProps) {
  const { foreground } = useOnboardingColors();
  return <Text style={{ color: foreground }}>Étape {current} sur {total}</Text>;
}

function OnboardingHeader({ current, total }: ProgressProps) {
  return (
    <View style={styles.header}>
      <OnboardingProgress current={current} total={total} />
    </View>
  );
}

export function OnboardingFooter({ primary, secondary, onBack }: {
  primary?: OnboardingAction;
  secondary?: OnboardingAction;
  onBack?: () => void;
}) {
  return (
    <View style={styles.footer}>
      {onBack && <OnboardingButton label="Retour" onPress={onBack} />}
      {primary && <OnboardingButton {...primary} outlined />}
      {secondary && <OnboardingButton {...secondary} />}
    </View>
  );
}

type LayoutProps = {
  step: OnboardingStep;
  title: string;
  subtitle?: string;
  primary?: OnboardingAction;
  secondary?: OnboardingAction;
  children?: ReactNode;
};

export function OnboardingLayout({ step, title, subtitle, primary, secondary, children }: LayoutProps) {
  const { data } = useOnboarding();
  const { background, foreground } = useOnboardingColors();
  const redirect = getStepRedirect(step, data);
  if (redirect) return <Redirect href={redirect} />;

  const steps = getOnboardingSteps(data);
  const index = steps.indexOf(step);
  const previous = steps[index - 1];

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: background }]}>
      <StatusBar style="auto" />
      <View style={styles.frame}>
        <OnboardingHeader current={index + 1} total={steps.length} />
        <ScrollView contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={[styles.title, { color: foreground }]}>{title}</Text>
          {subtitle && <Text style={{ color: foreground }}>{subtitle}</Text>}
          {children}
        </ScrollView>
        <OnboardingFooter
          onBack={previous ? () => router.dismissTo(previous) : undefined}
          primary={primary}
          secondary={secondary}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  frame: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: {
    minHeight: 48,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  content: { padding: 24, gap: 20 },
  title: { fontSize: 24, fontWeight: '600' },
  footer: { paddingHorizontal: 24, paddingVertical: 12, gap: 4 },
});

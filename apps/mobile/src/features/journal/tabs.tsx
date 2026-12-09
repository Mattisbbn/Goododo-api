import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Pressable } from '@/features/design/pressable';

import { Art, type ArtName } from '@/features/design/art';
import { Copy } from '@/features/design/components';
import { radius, spacing, useDesign } from '@/features/design/theme';

const tabs = [
  { label: 'Accueil', icon: 'home-inactive', selectedIcon: 'home', path: '/' },
  { label: 'Journal', icon: 'journal', selectedIcon: 'journal-active', path: '/journal' },
  { label: 'Planning', icon: 'planning' },
  { label: 'Moi', icon: 'person', selectedIcon: 'person-active', path: '/profile' },
] as const satisfies readonly { label: string; icon: ArtName; selectedIcon?: ArtName; path?: '/' | '/journal' | '/profile' }[];

export function GoododoTabs({ current }: { current: 'Accueil' | 'Journal' | 'Moi' }) {
  const { colors } = useDesign();
  return <View style={[styles.tabs, { backgroundColor: colors.surface, borderColor: colors.line }]}>
    {tabs.map(tab => {
      const active = tab.label === current;
      const path = 'path' in tab ? tab.path : undefined;
      const icon = active && 'selectedIcon' in tab ? tab.selectedIcon : tab.icon;
      return <Pressable key={tab.label} accessibilityRole="tab"
        accessibilityState={{ selected: active, disabled: !path }}
        disabled={!path} onPress={path && !active ? () => router.navigate(path) : undefined} style={styles.tab}>
        <View style={[styles.icon, active && { backgroundColor: colors.lime }]}><Art name={icon} /></View>
        <Copy tone={active ? 'text' : 'subtle'} variant={active ? 'eyebrow' : 'caption'}>{tab.label}</Copy>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderTopWidth: 1, paddingHorizontal: spacing.xs,
    paddingTop: 10, paddingBottom: 8, minHeight: 72 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  icon: { width: 56, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
});

import { useSyncExternalStore } from 'react';
import { Appearance, type TextStyle } from 'react-native';

const shared = {
  lime: '#c3fb47', limePressed: '#a8e02f', onLime: '#0c0d54',
  pink: '#f686f7', violet: '#574df1', onViolet: '#ffffff',
};

export const darkTheme = {
  ...shared, background: '#07083a', surface: '#0c0d54', raised: '#17186b',
  text: '#ffffff', muted: '#b9bad9', subtle: '#8486ae', accent: '#c3fb47',
  line: '#34368f', strongLine: '#a9a3f8', track: '#23257f', danger: '#ff7a96',
};

export const lightTheme: typeof darkTheme = {
  ...shared, background: '#eeeefa', surface: '#ffffff', raised: '#e0e0f5',
  text: '#1a1b3d', muted: '#5c5e80', subtle: '#8486ae', accent: '#574df1',
  line: '#d2d2ec', strongLine: '#574df1', track: '#d2d2ec', danger: '#c2185b',
};

function subscribeToAppearance(onChange: () => void) {
  const subscription = Appearance.addChangeListener(onChange);
  return () => subscription.remove();
}

function readAppearance() {
  return Appearance.getColorScheme();
}

function serverAppearance() {
  return 'light' as const;
}

export function useDesign() {
  const light = useSyncExternalStore(subscribeToAppearance, readAppearance, serverAppearance) === 'light';
  return { colors: light ? lightTheme : darkTheme, light };
}

export const type = {
  title: { fontFamily: 'HindBold', fontSize: 30, lineHeight: 33, letterSpacing: -0.3 },
  heading: { fontFamily: 'HindBold', fontSize: 22, lineHeight: 26.4 },
  card: { fontFamily: 'HindBold', fontSize: 18, lineHeight: 21.6 },
  timer: { fontFamily: 'HindBold', fontSize: 44, lineHeight: 48, fontVariant: ['tabular-nums'] },
  intro: { fontFamily: 'InterRegular', fontSize: 17, lineHeight: 25.5 },
  body: { fontFamily: 'InterRegular', fontSize: 15, lineHeight: 22.5 },
  label: { fontFamily: 'InterSemiBold', fontSize: 15, lineHeight: 21.75 },
  caption: { fontFamily: 'InterRegular', fontSize: 13, lineHeight: 18.85 },
  eyebrow: { fontFamily: 'InterBold', fontSize: 12, lineHeight: 14.4, letterSpacing: 0.72 },
  button: { fontFamily: 'InterBold', fontSize: 16, lineHeight: 19.2 },
} as const satisfies Record<string, TextStyle>;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, screen: 20, xl: 24 };
export const radius = { sm: 8, md: 16, lg: 20, pill: 999 };

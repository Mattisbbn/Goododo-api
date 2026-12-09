import { Image } from 'expo-image';

const assets = {
  'welcome': { source: require('../../../assets/figma/welcome.png'), size: 200 },
  'profile': { source: require('../../../assets/figma/profile.png'), size: 150 },
  'back': { source: require('../../../assets/figma/back.svg'), size: 24 },
  'back-light': { source: require('../../../assets/figma/back-light.svg'), size: 24 },
  'check': { source: require('../../../assets/figma/check.svg'), size: 16 },
  'check-line': { source: require('../../../assets/figma/check-line.svg'), size: 20 },
  'check-big': { source: require('../../../assets/figma/check-big.svg'), size: 44 },
  'lock': { source: require('../../../assets/figma/lock.svg'), size: 24 },
  'avatar': { source: require('../../../assets/figma/avatar.svg'), size: 44 },
  'home': { source: require('../../../assets/figma/home.svg'), size: 22 },
  'journal': { source: require('../../../assets/figma/journal.svg'), size: 22 },
  'planning': { source: require('../../../assets/figma/planning.svg'), size: 22 },
  'person': { source: require('../../../assets/figma/person.svg'), size: 22 },
  'journal-active': { source: require('../../../assets/figma/journal-active.svg'), size: 22 },
  'person-active': { source: require('../../../assets/figma/person-active.svg'), size: 22 },
  'home-inactive': { source: require('../../../assets/figma/home-inactive.svg'), size: 22 },
  'close': { source: require('../../../assets/figma/close.svg'), size: 24 },
  'close-light': { source: require('../../../assets/figma/close-light.svg'), size: 24 },
  'mood-1': { source: require('../../../assets/figma/mood-1.svg'), size: 32 },
  'mood-2': { source: require('../../../assets/figma/mood-2.svg'), size: 32 },
  'mood-3': { source: require('../../../assets/figma/mood-3.svg'), size: 32 },
  'mood-4': { source: require('../../../assets/figma/mood-4.svg'), size: 32 },
  'mood-5': { source: require('../../../assets/figma/mood-5.svg'), size: 32 },
  'eye': { source: require('../../../assets/figma/eye.svg'), size: 24 },
  'micro': { source: require('../../../assets/figma/micro.svg'), size: 24 },
  'noise': { source: require('../../../assets/figma/noise.svg'), size: 24 },
  'speech': { source: require('../../../assets/figma/speech.svg'), size: 24 },
} as const;

export type ArtName = keyof typeof assets;

export function Art({ name, tintColor }: {
  name: ArtName;
  tintColor?: string;
}) {
  const { source, size } = assets[name];
  return <Image source={source} contentFit="contain" tintColor={tintColor}
    accessible={false} importantForAccessibility="no" style={{ width: size, height: size }} />;
}

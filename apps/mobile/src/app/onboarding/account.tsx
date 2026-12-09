import { router } from 'expo-router';
import { View } from 'react-native';

import { Art } from '@/features/design/art';
import { Action, Copy, Heading, Screen, layout } from '@/features/design/components';
import { GoogleAction } from '@/features/design/google-action';
import { useDesign } from '@/features/design/theme';

export default function KeepProfile() {
  const { colors } = useDesign();
  return <Screen onBack={() => router.back()} footer={<>
    <GoogleAction />
    <Action label="Continuer avec mon e-mail" onPress={() => router.push({ pathname: '/auth', params: { screen: 'signup' } })} />
    <Action label="Continuer sans compte" variant="text" onPress={() => router.push('/onboarding/privacy')} />
  </>}>
    <Heading kicker="TON COMPTE" title="On garde ton profil au chaud ?"
      description="Crée ton compte pour retrouver tes nuits, même si tu changes de téléphone." />
    <View style={layout.row}>
      <Art name="lock" tintColor={colors.text} />
      <Copy variant="caption" tone="muted" style={layout.grow}>Tes nuits restent à toi. On ne les vend à personne.</Copy>
    </View>
  </Screen>;
}

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Pressable } from '@/features/design/pressable';

import { Art } from '@/features/design/art';
import { Action, Copy, Heading, Screen, layout } from '@/features/design/components';
import { GoogleAction } from '@/features/design/google-action';
import { radius, spacing, type, useDesign } from '@/features/design/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';

type AuthStage = 'login' | 'signup' | 'forgot' | 'verify' | 'sent' | 'reset';

function open(stage: AuthStage) {
  router.push({ pathname: '/auth', params: { screen: stage } });
}

function Field({ label, email, password, placeholder }: {
  label: string;
  email?: boolean;
  password?: boolean;
  placeholder?: string;
}) {
  const { colors } = useDesign();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    <Copy variant="caption">{label}</Copy>
    <View style={[layout.row, styles.input, {
      backgroundColor: colors.surface, borderColor: focused ? colors.violet : colors.line,
    }]}>
      <TextInput accessibilityLabel={label} autoCapitalize={email || password ? 'none' : 'sentences'}
        autoComplete={email ? 'email' : password ? 'off' : undefined}
        keyboardType={email ? 'email-address' : 'default'} secureTextEntry={password && !visible}
        placeholder={placeholder} placeholderTextColor={colors.subtle} autoCorrect={!email && !password}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={[type.body, styles.textInput, { color: colors.text }]} />
      {password && <Pressable accessibilityRole="button"
        accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        onPress={() => setVisible(value => !value)} style={styles.eye}>
        <Art name="eye" tintColor={colors.muted} />
      </Pressable>}
    </View>
  </View>;
}

export default function AuthRoute() {
  const { screen } = useLocalSearchParams<{ screen?: AuthStage }>();
  const { completed } = useOnboarding();
  const back = () => router.canGoBack() ? router.back() : router.replace(completed ? '/profile' : '/');

  if (screen === 'signup') return <Screen onBack={back} footer={<>
    <Copy variant="caption" tone="muted" style={styles.center}>CGU et politique de confidentialité</Copy>
    <Action label="Créer mon compte" />
  </>}>
    <Heading kicker="TON COMPTE" title="Dernière ligne droite." />
    <Field label="Ton prénom" placeholder="Cathy" />
    <Field label="Ton nom" placeholder="Durand" />
    <Field label="Ton pseudo (facultatif)" placeholder="Cathy la nuit" />
    <Field label="Ton e-mail" email placeholder="cathy@exemple.fr" />
    <Field label="Ton mot de passe" password placeholder="••••••••" />
  </Screen>;

  if (screen === 'forgot') return <Screen onBack={back} footer={<Action label="M’envoyer le lien" />}>
    <Heading kicker="MOT DE PASSE OUBLIÉ" title="Ça arrive à tout le monde."
      description="Surtout après une garde. Saisis ton adresse e-mail." />
    <Field label="Ton e-mail" email placeholder="cathy@exemple.fr" />
  </Screen>;

  if (screen === 'reset') return <Screen onBack={back} footer={<Action label="Enregistrer et me connecter" />}>
    <Heading kicker="NOUVEAU MOT DE PASSE" title="On repart à zéro."
      description="Choisis un nouveau mot de passe." />
    <Field label="Ton nouveau mot de passe" password placeholder="••••••••" />
  </Screen>;

  if (screen === 'verify' || screen === 'sent') return <Screen onBack={back}
    contentStyle={[layout.center, styles.centered]} footer={<>
      <Action label="Ouvrir mes mails" />
      <Action label="Rien reçu ? Renvoyer le lien" variant="text" />
    </>}>
    <Art name="welcome" />
    <Heading centered kicker="APERÇU" title={screen === 'verify' ? 'Vérifie ton e-mail.' : 'Lien de réinitialisation'}
      description="L’envoi d’e-mails est indisponible dans cette version locale." />
  </Screen>;

  return <Screen onBack={back} footer={<>
    <Action label="Me connecter" />
    <Action label="Mot de passe oublié ?" variant="text" onPress={() => open('forgot')} />
  </>}>
    <Heading kicker="CONNEXION" title="Te revoilà !" description="Tes nuits t’attendaient." />
    <GoogleAction />
    <Copy tone="muted" variant="caption" style={styles.center}>ou</Copy>
    <Field label="Ton e-mail" email placeholder="cathy@exemple.fr" />
    <Field label="Ton mot de passe" password />
  </Screen>;
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  input: { borderWidth: 1.5, borderRadius: radius.md, minHeight: 52, paddingHorizontal: spacing.md },
  textInput: { flex: 1, minHeight: 48, paddingVertical: spacing.sm },
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  centered: { gap: spacing.screen },
});

import { router } from 'expo-router';
import { View } from 'react-native';

import { Action, Chip, Copy, Heading, Screen, layout } from '@/features/design/components';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { ageOptions, genderOptions, questions } from '@/features/onboarding/onboarding-data';

export default function AboutYou() {
  const { data, setData } = useOnboarding();
  return <Screen onBack={() => router.dismissTo('/')} footer={<Action label="Continuer"
    disabled={!data.age || !data.gender} onPress={() => router.push({
      pathname: '/onboarding/question/[id]', params: { id: questions[0].id },
    })} />}>
    <Heading kicker="AVANT DE COMMENCER" title="D’abord, un peu de toi."
      description="Ça nous aide à adapter les conseils. Rien n’est partagé sans ton accord." />
    <View style={layout.group}>
      <Copy variant="label">Ta tranche d’âge *</Copy>
      <View style={layout.wrap}>{ageOptions.map(age => <Chip key={age} label={age} selected={data.age === age}
        onPress={() => setData(value => ({ ...value, age }))} />)}</View>
    </View>
    <View style={layout.group}>
      <Copy variant="label">Tu es… *</Copy>
      <View style={layout.wrap}>{genderOptions.map(gender => <Chip key={gender} label={gender}
        selected={data.gender === gender} onPress={() => setData(value => ({ ...value, gender }))} />)}</View>
    </View>
  </Screen>;
}

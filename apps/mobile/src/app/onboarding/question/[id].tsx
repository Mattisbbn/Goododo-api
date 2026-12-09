import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Action, Heading, Option, Progress, Screen, layout } from '@/features/design/components';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { questions, toggleChoice } from '@/features/onboarding/onboarding-data';

export default function OnboardingQuestion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, setData } = useOnboarding();
  const index = questions.findIndex(question => question.id === id);
  const question = questions[index];
  if (!question || !data.age || !data.gender) return <Redirect href="/onboarding/profile" />;

  const selected = data.answers[id] ?? [];
  const next = questions[index + 1];

  function continueToNext() {
    if (next) router.push({ pathname: '/onboarding/question/[id]', params: { id: next.id } });
    else router.push('/onboarding/summary');
  }

  function skip() {
    setData(value => ({ ...value, answers: { ...value.answers, [id]: [] } }));
    continueToNext();
  }

  return <Screen onBack={() => router.back()} onSkip={skip} footer={<>
    <Action label={next ? 'Continuer' : 'Voir mon profil'} disabled={selected.length === 0} onPress={continueToNext} />
    {!next && <Action label="Passer cette question" variant="text" onPress={skip} />}
  </>}>
    <Progress step={index + 1} total={questions.length} />
    <Heading kicker={`QUESTION ${index + 1} SUR ${questions.length}${next ? '' : ' · FACULTATIVE'}`}
      title={question.title} description={question.intro} />
    <View style={layout.group}>
      {question.choices.map(({ label, detail }) => <Option key={label} title={label} description={detail}
        multiple={question.multiple} selected={selected.includes(label)}
        onPress={() => setData(value => ({
          ...value,
          answers: { ...value.answers, [id]: question.multiple ? toggleChoice(value.answers[id] ?? [], label) : [label] },
        }))} />)}
    </View>
  </Screen>;
}

import type { Rating } from '@/features/sleep-acoustics/acoustics-native';

export const ageOptions = ['18–24 ans', '25–34 ans', '35–44 ans', '45–54 ans', '55 ans et +'];
export const genderOptions = ['Une femme', 'Un homme', 'Autre', 'Je préfère ne pas répondre'];

type Question = {
  id: string;
  title: string;
  intro: string;
  choices: readonly { label: string; detail?: string }[];
  multiple?: boolean;
};

export const questions: readonly Question[] = [
  {
    id: 'horaires', title: 'Et tes horaires ?', intro: 'Plusieurs réponses possibles.', multiple: true,
    choices: [
      { label: 'Des gardes de nuit' }, { label: 'Des roulements matin / après-midi' },
      { label: 'Des journées de 12 h' }, { label: 'Des horaires fixes' },
    ],
  },
  {
    id: 'enfant', title: 'Un enfant qui se réveille la nuit ?', intro: 'Ses réveils comptent dans tes nuits.',
    choices: [
      { label: 'Oui, un bébé de moins de 1 an' }, { label: 'Oui, un enfant de 1 à 3 ans' },
      { label: 'Oui, un enfant plus grand' }, { label: 'Non' },
    ],
  },
  {
    id: 'logement', title: 'La nuit, chez toi, c’est plutôt…', intro: 'Le bruit et la lumière jouent sur ton sommeil.',
    choices: [
      { label: 'Calme et sombre' }, { label: 'Un peu de bruit ou de lumière' },
      { label: 'Bruyant (rue, voisins, bébé…)' },
    ],
  },
  {
    id: 'soir', title: 'Le soir, ta tête…', intro: 'Pas de bonne ou de mauvaise réponse.',
    choices: [{ label: 'Se met en pause facilement' }, { label: 'Tourne un peu' }, { label: 'Repasse toute la journée' }],
  },
  {
    id: 'siestes', title: 'Et les siestes ?', intro: 'Bien placée, une sieste de 20 minutes aide vraiment.',
    choices: [
      { label: 'Jamais le temps' }, { label: 'Parfois, mais souvent trop longues' }, { label: 'Je suis pro de la sieste' },
    ],
  },
  {
    id: 'travail', title: 'Et côté boulot ?',
    intro: 'Facultatif : ça nous aide à adapter tes conseils à ton métier. Tu peux passer.',
    choices: [
      { label: 'Soignant·e', detail: 'Hôpital, clinique, Ehpad, libéral' },
      { label: 'Autre métier en horaires décalés', detail: 'Sécurité, transport, industrie…' },
      { label: 'Horaires de bureau', detail: 'Plutôt la journée, en semaine' },
      { label: 'Études ou alternance', detail: 'Cours, stages, examens' },
    ],
  },
];

export type OnboardingData = { age: string | null; gender: string | null; answers: Record<string, string[]> };
export type Consent = { nights: boolean; reminders: boolean; statistics: boolean; offers: boolean };
export type NightNote = {
  id: string;
  date: number;
  sessionId?: string;
  mood: Rating;
  pattern: string | null;
  energy: Rating | null;
  tags: string[];
};

export const defaultConsent: Consent = { nights: true, reminders: true, statistics: false, offers: false };

export function toggleChoice(current: string[], option: string) {
  return current.includes(option) ? current.filter(value => value !== option) : [...current, option];
}

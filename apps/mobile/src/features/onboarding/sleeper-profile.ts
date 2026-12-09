import type { OnboardingData } from './onboarding-data';

export function getSleeperProfile({ answers, gender }: OnboardingData) {
  const { enfant = [], horaires = [], travail = [], logement = [], soir = [], siestes = [] } = answers;

  if (enfant.some(answer => answer.startsWith('Oui'))) {
    const titles: Record<string, string> = {
      'Une femme': 'La reine des micro-nuits',
      'Un homme': 'Le roi des micro-nuits',
    };
    return {
      title: (gender && titles[gender]) || 'Les micro-nuits',
      description: 'Des réveils ponctuent tes nuits. Ton journal peut t’aider à repérer les périodes de repos que tu arrives à prendre.',
    };
  }
  if (horaires.some(answer => answer !== 'Des horaires fixes') || travail.includes('Autre métier en horaires décalés')) {
    return {
      title: 'Un rythme qui bouge',
      description: 'Tes horaires changent ou s’étendent sur de longues journées. Observe à quels moments tu arrives à récupérer selon ton planning.',
    };
  }
  if (logement.includes('Un peu de bruit ou de lumière') || logement.includes('Bruyant (rue, voisins, bébé…)')) {
    return {
      title: 'Des nuits mouvementées',
      description: 'Le bruit ou la lumière font partie de tes nuits. Compare les soirées où ton environnement change.',
    };
  }
  if (soir.includes('Tourne un peu') || soir.includes('Repasse toute la journée')) {
    return {
      title: 'L’esprit encore éveillé',
      description: 'Tes pensées restent actives le soir. Note les habitudes qui t’aident à décrocher avant de te coucher.',
    };
  }
  if (siestes.includes('Jamais le temps') || siestes.includes('Parfois, mais souvent trop longues')) {
    return {
      title: 'Du repos à trouver',
      description: 'Trouver un créneau pour une sieste est parfois difficile. Observe ton énergie les jours avec et sans sieste.',
    };
  }
  if (horaires.includes('Des horaires fixes')) {
    return {
      title: 'Des horaires réguliers',
      description: 'Tes horaires sont fixes. Ton journal peut t’aider à repérer les habitudes qui te conviennent.',
    };
  }
  return {
    title: 'Ton rythme, à ton rythme',
    description: 'Repère ce qui t’aide à trouver ton rythme, une nuit à la fois.',
  };
}

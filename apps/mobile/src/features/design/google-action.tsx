import { Action, Copy } from './components';
import { useDesign } from './theme';

export function GoogleAction() {
  const { colors } = useDesign();
  return <Action label="Continuer avec Google" variant="secondary" style={{ minHeight: 52, backgroundColor: colors.surface }}
    leading={<Copy variant="heading" style={{ color: '#4285f5' }}>G</Copy>} />;
}

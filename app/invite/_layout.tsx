import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { MODAL_ANIMATION } from '@/constants/navigation';

export default function InviteLayout() {
  const { theme } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.surface },
        animation: MODAL_ANIMATION,
        // Modal-style presentation feels right for an interstitial accept screen.
        presentation: 'modal',
      }}
    />
  );
}

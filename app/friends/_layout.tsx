import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { PUSH_ANIMATION } from '@/constants/navigation';

export default function FriendsLayout() {
  const { theme } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
        animation: PUSH_ANIMATION,
      }}
    />
  );
}

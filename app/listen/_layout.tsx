import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { MODAL_ANIMATION, PUSH_ANIMATION } from '@/constants/navigation';

export default function ListenLayout() {
  const { theme } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
        animation: PUSH_ANIMATION,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="book/[id]" />
      <Stack.Screen name="category/[cat]" />
      <Stack.Screen name="search" />
      <Stack.Screen
        name="player"
        options={{ animation: MODAL_ANIMATION, presentation: 'modal' }}
      />
    </Stack>
  );
}

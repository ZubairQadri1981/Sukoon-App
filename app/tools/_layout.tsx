import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { PUSH_ANIMATION } from '@/constants/navigation';

export default function ToolsLayout() {
  const { theme } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
        animation: PUSH_ANIMATION,
      }}
    >
      {/* The first of the Salah top tabs, and where its screens fall back to: replacing back into it
          slides the way Back does. */}
      <Stack.Screen name="salah-tracker" options={{ animationTypeForReplace: 'pop' }} />
      {/* The middle tab: forward from Today, back from Invites (SalahTopTabs then passes `back`). */}
      <Stack.Screen
        name="salah-friends"
        options={({ route }) => ({
          animationTypeForReplace: (route.params as { back?: string } | undefined)?.back ? 'pop' : 'push',
        })}
      />
    </Stack>
  );
}

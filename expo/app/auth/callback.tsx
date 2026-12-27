import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useTheme } from '@/theme/ThemeProvider';
import { takeReturnPath } from '@/utils/returnPath';

// OAuth callback route. On native, useAuthStore receives the sabbah:// URL,
// exchanges the authorization code, and updates the shared Supabase session.
// Do not redirect to "/" immediately: that can race the code exchange.
export default function AuthCallback() {
  const router = useRouter();
  const theme = useTheme();
  const { user, isLoading } = useAuthStore();

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (!isLoading) router.replace(takeReturnPath());
      return;
    }

    // The callback URL may arrive just before or just after this screen mounts.
    // Wait for the auth store to observe the completed Supabase session.
    if (isLoading) return;

    if (user) {
      router.replace('/(tabs)/tasbih');
      return;
    }

    // Avoid an infinite spinner if Google was cancelled or the callback failed.
    // The auth store remains the source of truth; no credentials are modified.
    const timeout = setTimeout(() => {
      router.replace('/(auth)/sign-in');
    }, 12_000);

    return () => clearTimeout(timeout);
  }, [isLoading, user, router]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
      <ActivityIndicator size="large" color={theme.primary} />
    </View>
  );
}

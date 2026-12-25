import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useTheme } from '@/theme/ThemeProvider';
import { takeReturnPath } from '@/utils/returnPath';

// يعود إليها المتصفح بعد Google على الويب
export default function AuthCallback() {
  const router = useRouter();
  const theme = useTheme();
  const { isLoading } = useAuthStore();

  useEffect(() => {
    if (isLoading) return;
    router.replace(Platform.OS === 'web' ? takeReturnPath() : '/');
  }, [isLoading, router]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: theme.background }}>
      <ActivityIndicator size="large" color={theme.primary} />
    </View>
  );
}

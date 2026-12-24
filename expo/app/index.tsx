import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '@/theme/ThemeProvider';
import { useAuthStore } from '@/hooks/useAuthStore';

const WELCOME_SEEN_KEY = 'welcome_screen_seen';
const GOLD = '#D9874D';
const INDEX_TAG = '[Index]';

export default function Index() {
  const router = useRouter();
  const theme = useTheme();
  const [loading, setLoading] = useState<boolean>(true);
  const { user, isLoading: isAuthLoading } = useAuthStore();

  useEffect(() => {
    let isMounted = true;

    const checkWelcomeStatus = async () => {
      if (isAuthLoading) return;
      if (!user) {
        router.replace('/(auth)/sign-in');
        setLoading(false);
        return;
      }
      try {
        console.log(INDEX_TAG, 'Checking welcome screen status...');
        const val = await AsyncStorage.getItem(WELCOME_SEEN_KEY);
        const seen = val === 'true';
        if (!isMounted) return;

        if (seen) {
          console.log(INDEX_TAG, 'Welcome seen, navigating to tabs');
          router.replace('/(tabs)/tasbih');
        } else {
          console.log(INDEX_TAG, 'First launch, showing welcome');
          router.replace('/welcome');
        }
      } catch (e) {
        console.log(INDEX_TAG, 'Navigation error:', e);
        if (isMounted) {
          router.replace('/welcome');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    checkWelcomeStatus();

    return () => {
      isMounted = false;
    };
  }, [router, user, isAuthLoading]);

  return (
    <View style={[styles.loader, { backgroundColor: theme.background }]} testID="index-screen">
      {loading && <ActivityIndicator size="large" color={GOLD} />}
    </View>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

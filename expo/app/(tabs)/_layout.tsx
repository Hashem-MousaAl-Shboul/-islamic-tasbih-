import { memo } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import OptimizedTabBar from '@/components/OptimizedTabBar';
import QuranMiniPlayer from '@/components/QuranMiniPlayer';
import { AdhanMiniPlayer } from '@/components/AdhanMiniPlayer';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useQuranAudioControls } from '@/hooks/useQuranAudio';

const FloatingPlayers = memo(function FloatingPlayers() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentSurah } = useQuranAudioControls();
  const miniBottomOffset = Math.max(insets.bottom, 10) + 74;

  return (
    <>
      <AdhanMiniPlayer
        bottomOffset={currentSurah ? miniBottomOffset + 66 : miniBottomOffset}
        onOpenAdhan={() => router.push('/(tabs)/adhan')}
      />
      <QuranMiniPlayer />
    </>
  );
});

export default function TabsLayout() {
  const { t, currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';

  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          headerShown: false,
          freezeOnBlur: true,
          animation: 'none',
        }}
        tabBar={(props) => <OptimizedTabBar {...props} />}
      >
        <Tabs.Screen
          name="tasbih"
          options={{
            title: t('tasbih') || (isArabic ? 'التسبيح' : 'Tasbih'),
          }}
        />
        <Tabs.Screen
          name="adhan"
          options={{
            title: isArabic ? 'الأذان' : 'Adhan',
          }}
        />
        <Tabs.Screen
          name="qibla"
          options={{
            title: t('qibla') || (isArabic ? 'القبلة' : 'Qibla'),
          }}
        />
        <Tabs.Screen
          name="quran"
          options={{
            title: t('quran') || (isArabic ? 'القرآن' : 'Quran'),
          }}
        />
        <Tabs.Screen
          name="adhkar"
          options={{
            title: t('adhkar') || (isArabic ? 'الأذكار' : 'Adhkar'),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: t('settings') || (isArabic ? 'الإعدادات' : 'Settings'),
          }}
        />
      </Tabs>

      <FloatingPlayers />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

import { memo } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import {
  BookOpen,
  CircleDot,
  Compass,
  Heart,
  Settings,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useAuthStore } from '@/hooks/useAuthStore';
import UserAvatar from '@/components/UserAvatar';
import { androidTextFix } from '@/utils/androidOptimizations';

function MinaretIcon({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2.5C11.1 3.7 10.6 4.7 10.6 5.6C10.6 6.4 11.2 7 12 7C12.8 7 13.4 6.4 13.4 5.6C13.4 4.7 12.9 3.7 12 2.5Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Rect
        x={9.5}
        y={7.5}
        width={5}
        height={4.2}
        rx={0.9}
        stroke={color}
        strokeWidth={1.8}
      />
      <Path
        d="M8 12H16M8.8 12L8.2 20.5H15.8L15.2 12M6.5 20.5H17.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M12 14.5V17"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

interface TabBarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options?: { title?: string } }>;
  navigation?: {
    emit: (e: { type: string; target: string; canPreventDefault: boolean }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
  emitter?: {
    emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };
  };
  navigateToTab?: (routeKey: string) => void;
}

export const OptimizedTabBar = memo(function OptimizedTabBar({
  state,
  descriptors,
  navigation,
  emitter,
  navigateToTab,
}: TabBarProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const { user, profile } = useAuthStore();
  const photoURL =
    profile?.photoURL ||
    (user?.user_metadata?.avatar_url as string | undefined) ||
    (user?.user_metadata?.picture as string | undefined) ||
    null;
  const isAuthenticated = Boolean(user);

  const isGolden = theme.mode === 'golden';
  const isDark = theme.mode === 'dark';

  const containerBg = isGolden
    ? 'rgba(18, 15, 8, 0.96)'
    : isDark
      ? 'rgba(33, 21, 16, 0.96)'
      : 'rgba(255, 253, 249, 0.96)';

  const containerBorder = isGolden
    ? 'rgba(217, 135, 77, 0.45)'
    : isDark
      ? 'rgba(255, 255, 255, 0.1)'
      : 'rgba(23, 59, 45, 0.12)';

  const activeColor = isGolden
    ? '#F5C451'
    : isDark
      ? '#D9874D'
      : Colors.primary;

  const activePillBg = isGolden
    ? 'rgba(245, 196, 81, 0.16)'
    : isDark
      ? 'rgba(217, 135, 77, 0.16)'
      : 'rgba(27, 67, 50, 0.1)';

  const inactiveColor = isGolden
    ? 'rgba(255, 247, 223, 0.62)'
    : isDark
      ? '#8B95AA'
      : '#8A6A58';

  const renderIcon = (routeName: string, color: string) => {
    switch (routeName) {
      case 'tasbih':
        return <CircleDot size={20} color={color} />;
      case 'adhan':
        return <MinaretIcon size={20} color={color} />;
      case 'qibla':
        return <Compass size={20} color={color} />;
      case 'quran':
        return <BookOpen size={20} color={color} />;
      case 'adhkar':
        return <Heart size={20} color={color} />;
      case 'settings': {
        // صورة المستخدم تحل محل أيقونة الإعدادات بعد تسجيل الدخول
        if (isAuthenticated) {
          return (
            <View
              style={[
                styles.avatarRing,
                { borderColor: color, opacity: photoURL ? 1 : 0.9 },
              ]}
            >
              <UserAvatar uri={photoURL} size={24} color={color} background={activePillBg} />
            </View>
          );
        }
        return <Settings size={20} color={color} />;
      }
      default:
        return <Settings size={20} color={color} />;
    }
  };

  const fallbackLabel = (routeName: string) => {
    switch (routeName) {
      case 'tasbih':
        return isArabic ? 'التسبيح' : 'Tasbih';
      case 'adhan':
        return isArabic ? 'الأذان' : 'Adhan';
      case 'qibla':
        return isArabic ? 'القبلة' : 'Qibla';
      case 'quran':
        return isArabic ? 'القرآن' : 'Quran';
      case 'adhkar':
        return isArabic ? 'الأذكار' : 'Adhkar';
      case 'settings':
        return isArabic ? 'الإعدادات' : 'Settings';
      default:
        return routeName;
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrap,
        {
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: containerBg,
            borderColor: containerBorder,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key] ?? {};
          const rawLabel = options?.title ?? fallbackLabel(route.name);
          const isFocused = state.index === index;

          const onPress = () => {
            if (!isFocused) {
              const event = navigation?.emit
                ? navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  })
                : emitter?.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
              if (!event?.defaultPrevented) {
                if (navigateToTab) {
                  navigateToTab(route.key);
                } else if (navigation?.navigate) {
                  navigation.navigate(route.name);
                }
              }
              if (Platform.OS !== 'web') {
                void Haptics.selectionAsync().catch(() => {});
              }
            }
          };

          const color = isFocused ? activeColor : inactiveColor;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
              style={[
                styles.tabItem,
                isFocused && { backgroundColor: activePillBg },
              ]}
            >
              {renderIcon(route.name, color)}
              <Text
                style={[
                  styles.label,
                  { color, fontWeight: isFocused ? '800' : '600' },
                  androidTextFix,
                ]}
                numberOfLines={1}
              >
                {rawLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 10,
    zIndex: 40,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 6,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderRadius: 16,
    gap: 3,
  },
  label: {
    fontSize: 10,
    textAlign: 'center',
  },
  avatarRing: {
    borderWidth: 1.5,
    borderRadius: 13,
    padding: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default OptimizedTabBar;

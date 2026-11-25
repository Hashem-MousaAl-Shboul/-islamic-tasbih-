import React, { memo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { Colors } from '@/constants/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { androidTextFix } from '@/utils/androidOptimizations';

export interface UnifiedHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  leftAction?: React.ReactNode;
  rightAction?: React.ReactNode;
  darkSurface?: boolean;
  style?: StyleProp<ViewStyle>;
  showBackButton?: boolean;
}

export const UnifiedHeader = memo(function UnifiedHeader({
  title,
  subtitle,
  onBack,
  leftAction,
  rightAction,
  darkSurface = false,
  style,
}: UnifiedHeaderProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const isGolden = theme.mode === 'golden';
  const useDarkPalette = darkSurface || theme.mode === 'dark';

  const gradientColors: [string, string] = isGolden
    ? ['#1A1509', '#0B0A07']
    : useDarkPalette
      ? ['#151A28', '#1F263A']
      : [Colors.primary, Colors.primaryDark];

  const textColor = isGolden ? Colors.golden.text : '#FFFFFF';
  const subtitleColor = isGolden
    ? 'rgba(245, 196, 81, 0.85)'
    : 'rgba(255, 255, 255, 0.78)';
  const borderColor = isGolden
    ? 'rgba(212, 168, 83, 0.35)'
    : useDarkPalette
      ? 'rgba(255, 255, 255, 0.08)'
      : 'rgba(255, 255, 255, 0.14)';

  return (
    <LinearGradient
      colors={gradientColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.headerContainer,
        {
          paddingTop: insets.top + 8,
          borderBottomColor: borderColor,
        },
        style,
      ]}
    >
      <View style={styles.contentRow}>
        <View style={styles.sideSlot}>
          {onBack ? (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.75}
              style={[
                styles.backBtn,
                {
                  backgroundColor: isGolden
                    ? 'rgba(212, 168, 83, 0.14)'
                    : 'rgba(255, 255, 255, 0.12)',
                  borderColor: isGolden
                    ? 'rgba(212, 168, 83, 0.4)'
                    : 'rgba(255, 255, 255, 0.16)',
                },
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <ChevronRight size={20} color={isGolden ? Colors.secondary : '#FFFFFF'} />
            </TouchableOpacity>
          ) : (
            leftAction ?? null
          )}
        </View>

        <View style={styles.titleSlot}>
          <Text
            style={[styles.titleText, { color: textColor }, androidTextFix]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[styles.subtitleText, { color: subtitleColor }, androidTextFix]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={[styles.sideSlot, styles.sideSlotEnd]}>
          {rightAction ?? null}
        </View>
      </View>
    </LinearGradient>
  );
});

UnifiedHeader.displayName = 'UnifiedHeader';

const styles = StyleSheet.create({
  headerContainer: {
    paddingBottom: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
    gap: 8,
  },
  sideSlot: {
    minWidth: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  sideSlotEnd: {
    justifyContent: 'flex-end',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  titleText: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  subtitleText: {
    fontSize: 12,
    marginTop: 2,
    textAlign: 'center',
  },
});

export default UnifiedHeader;

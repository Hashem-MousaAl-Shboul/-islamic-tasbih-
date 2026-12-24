import React, { memo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  StyleProp,
  ViewStyle,
} from 'react-native';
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

  // لون واحد هو لون سماء شاشة التسبيح (أو ليلها في الداكن)
  const headerColor = isGolden ? '#0B0A07' : useDarkPalette ? '#1A100C' : '#FDEFDF';
  const textColor = isGolden ? Colors.golden.text : useDarkPalette ? '#FBEBD9' : '#371C0D';
  const subtitleColor = useDarkPalette || isGolden ? 'rgba(251, 235, 217, 0.75)' : '#6B3D26';
  const borderColor = useDarkPalette || isGolden ? 'rgba(251, 235, 217, 0.1)' : 'rgba(55, 28, 13, 0.1)';

  return (
    <View
      style={[
        styles.headerContainer,
        {
          paddingTop: insets.top + 8,
          borderBottomColor: borderColor,
          backgroundColor: headerColor,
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
                  backgroundColor: theme.primaryLight,
                  borderColor: theme.border,
                },
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <ChevronRight size={20} color={textColor} />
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
    </View>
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

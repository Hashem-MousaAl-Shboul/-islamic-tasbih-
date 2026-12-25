import { memo, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { androidTextFix } from '@/utils/androidOptimizations';

export type PickerMode = 'light' | 'dark';

// المسارات مطابقة لملف design/figma/theme-mode-icons.svg
const CRESCENT =
  'M31 13C22 15 15.5 22.8 15.5 32.2C15.5 42.8 24 51 34.5 51C41.6 51 47.8 47.2 51 41.500C49.200 42 47.300 42.300 45.300 42.300C34.800 42.300 26.300 33.900 26.300 23.500C26.300 19.600 28 15.800 31 13Z';
const SPARKLE_BIG = 'M43 14Q44.200 20.800 51 22Q44.200 23.200 43 30Q41.800 23.200 35 22Q41.800 20.800 43 14Z';
const SPARKLE_SMALL = 'M52 30Q52.600 33.400 56 34Q52.600 34.600 52 38Q51.400 34.600 48 34Q51.400 33.400 52 30Z';

const SunIcon = memo(function SunIcon() {
  return (
    <Svg width={60} height={60} viewBox="0 0 64 64">
      <Defs>
        <LinearGradient id="tmSunSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE9C2" />
          <Stop offset="1" stopColor="#F7C590" />
        </LinearGradient>
        <LinearGradient id="tmSunCore" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F6A64A" />
          <Stop offset="1" stopColor="#C4603A" />
        </LinearGradient>
      </Defs>
      <Circle cx={32} cy={32} r={31} fill="url(#tmSunSky)" />
      <G stroke="#C4603A" strokeWidth={3} strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <Line key={deg} x1={32} y1={11} x2={32} y2={deg % 90 === 0 ? 16 : 14} transform={`rotate(${deg} 32 32)`} />
        ))}
      </G>
      <Circle cx={32} cy={32} r={11.5} fill="url(#tmSunCore)" />
      <Circle cx={28.5} cy={28.5} r={3} fill="#FFF3DC" opacity={0.7} />
    </Svg>
  );
});

const MoonIcon = memo(function MoonIcon() {
  return (
    <Svg width={60} height={60} viewBox="0 0 64 64">
      <Defs>
        <LinearGradient id="tmNightSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3A2418" />
          <Stop offset="1" stopColor="#6B3A26" />
        </LinearGradient>
        <LinearGradient id="tmMoon" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFE6B0" />
          <Stop offset="1" stopColor="#F09A66" />
        </LinearGradient>
      </Defs>
      <Circle cx={32} cy={32} r={31} fill="url(#tmNightSky)" />
      <Path d={CRESCENT} fill="url(#tmMoon)" />
      <Path d={SPARKLE_BIG} fill="#FFE6B0" />
      <Path d={SPARKLE_SMALL} fill="#FFE6B0" opacity={0.75} />
    </Svg>
  );
});

const OPTIONS = [
  { id: 'light', labelAr: 'فاتح', labelEn: 'Light', Icon: SunIcon, bg: '#FFF7EC', fg: '#371C0D' },
  { id: 'dark', labelAr: 'داكن', labelEn: 'Dark', Icon: MoonIcon, bg: '#1A100C', fg: '#FFF4E6' },
] as const;

interface CardProps {
  option: (typeof OPTIONS)[number];
  selected: boolean;
  label: string;
  accent: string;
  border: string;
  animate: boolean;
  onSelect: (mode: PickerMode) => void;
}

function ModeCard({ option, selected, label, accent, border, animate, onSelect }: CardProps) {
  const [progress] = useState(() => new Animated.Value(selected ? 1 : 0));
  const [press] = useState(() => new Animated.Value(1));
  const { Icon } = option;

  useEffect(() => {
    const toValue = selected ? 1 : 0;
    if (!animate) {
      progress.setValue(toValue);
      return;
    }
    Animated.spring(progress, { toValue, friction: 6, tension: 90, useNativeDriver: true }).start();
  }, [selected, animate, progress]);

  const pressTo = (toValue: number) => {
    if (animate) Animated.spring(press, { toValue, speed: 40, bounciness: 6, useNativeDriver: true }).start();
  };

  const iconScale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] });
  const iconSpin = progress.interpolate({ inputRange: [0, 1], outputRange: ['-35deg', '0deg'] });

  return (
    <Pressable
      style={styles.cardSlot}
      onPress={() => onSelect(option.id)}
      onPressIn={() => pressTo(0.96)}
      onPressOut={() => pressTo(1)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      testID={`theme-mode-${option.id}`}
    >
      <Animated.View
        style={[
          styles.card,
          { backgroundColor: option.bg, borderColor: selected ? accent : border, transform: [{ scale: press }] },
        ]}
      >
        <Animated.View style={[styles.badge, { backgroundColor: accent, opacity: progress, transform: [{ scale: progress }] }]}>
          <Check size={12} color="#FFFFFF" strokeWidth={3.5} />
        </Animated.View>
        <Animated.View style={{ transform: [{ scale: iconScale }, { rotate: iconSpin }] }}>
          <Icon />
        </Animated.View>
        <Text style={[styles.label, { color: option.fg }, androidTextFix]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

interface Props {
  value: string;
  isArabic: boolean;
  accent: string;
  border: string;
  animate: boolean;
  onSelect: (mode: PickerMode) => void;
}

export default function ThemeModePicker({ value, isArabic, accent, border, animate, onSelect }: Props) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {OPTIONS.map((option) => (
        <ModeCard
          key={option.id}
          option={option}
          selected={value === option.id}
          label={isArabic ? option.labelAr : option.labelEn}
          accent={accent}
          border={border}
          animate={animate}
          onSelect={onSelect}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  cardSlot: { flex: 1 },
  card: { alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: 18, borderWidth: 2 },
  badge: {
    position: 'absolute',
    top: 8,
    end: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 13, fontWeight: '800' },
});

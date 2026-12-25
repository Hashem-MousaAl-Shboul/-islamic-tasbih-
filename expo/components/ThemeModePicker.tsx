import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { androidTextFix } from '@/utils/androidOptimizations';

export type PickerMode = 'light' | 'dark' | 'system';

// المسارات مطابقة لملف design/figma/theme-mode-icons.svg
function ModeIcon({ mode, color }: { mode: PickerMode; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round">
      {mode === 'light' ? (
        <>
          <Path d="M5 5h14v14H5Z" />
          <Path d="M12 2.1L21.9 12L12 21.9L2.1 12Z" />
          <Circle cx={12} cy={12} r={3} fill={color} />
        </>
      ) : mode === 'dark' ? (
        <>
          <Path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.8 8.8 0 1 0 11.1 11.1Z" />
          <Path d="M17.500 3.500l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z" fill={color} strokeWidth={0.8} />
        </>
      ) : (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 3a9 9 0 0 1 0 18Z" fill={color} />
        </>
      )}
    </Svg>
  );
}

const OPTIONS = [
  { id: 'light', labelAr: 'فاتح', labelEn: 'Light' },
  { id: 'dark', labelAr: 'داكن', labelEn: 'Dark' },
  { id: 'system', labelAr: 'تلقائي', labelEn: 'Auto' },
] as const;

interface SegmentProps {
  mode: PickerMode;
  label: string;
  selected: boolean;
  accent: string;
  muted: string;
  animate: boolean;
  onSelect: (mode: PickerMode) => void;
}

function Segment({ mode, label, selected, accent, muted, animate, onSelect }: SegmentProps) {
  const [progress] = useState(() => new Animated.Value(selected ? 1 : 0));

  useEffect(() => {
    const toValue = selected ? 1 : 0;
    if (!animate) {
      progress.setValue(toValue);
      return;
    }
    Animated.spring(progress, { toValue, friction: 7, tension: 110, useNativeDriver: true }).start();
  }, [selected, animate, progress]);

  const color = selected ? '#FFFFFF' : muted;
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });

  return (
    <Pressable
      style={styles.segment}
      onPress={() => onSelect(mode)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      testID={`theme-mode-${mode}`}
    >
      <Animated.View style={[styles.thumb, { backgroundColor: accent, opacity: progress, transform: [{ scale }] }]} />
      <ModeIcon mode={mode} color={color} />
      <Text style={[styles.label, { color }, androidTextFix]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

interface Props {
  value: string;
  isArabic: boolean;
  accent: string;
  muted: string;
  track: string;
  animate: boolean;
  onSelect: (mode: PickerMode) => void;
}

export default function ThemeModePicker({ value, isArabic, accent, muted, track, animate, onSelect }: Props) {
  return (
    <View style={[styles.track, { backgroundColor: track }]} accessibilityRole="radiogroup">
      {OPTIONS.map((option) => (
        <Segment
          key={option.id}
          mode={option.id}
          label={isArabic ? option.labelAr : option.labelEn}
          selected={value === option.id}
          accent={accent}
          muted={muted}
          animate={animate}
          onSelect={onSelect}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 4, borderRadius: 16, gap: 4 },
  segment: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  thumb: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 12 },
  label: { fontSize: 13, fontWeight: '800' },
});

import { memo, useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { Check, ChevronDown, Plus, Sparkles } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeProvider';
import type { TasbihItem } from '@/hooks/useTasbihStore';
import { androidTextFix } from '@/utils/androidOptimizations';

interface TasbihSceneCanvasProps {
  activeDhikr: TasbihItem;
  dhikrList: TasbihItem[];
  showTransliteration?: boolean;
  showTranslation?: boolean;
  isArabic?: boolean;
  onIncrement: () => void;
  onSelectDhikr?: (id: string) => void;
  onOpenPicker?: () => void;
  onChangeTarget?: (target: number) => void;
  onOpenAddModal?: () => void;
}

const TARGET_QUICK_PRESETS = [33, 99, 100];

const PEBBLE_LAYOUT = [
  { x: -34, y: 12, rx: 9, ry: 6 },
  { x: -16, y: 14, rx: 10, ry: 6.5 },
  { x: 4, y: 13, rx: 9.5, ry: 6.5 },
  { x: 24, y: 13, rx: 9, ry: 6 },
  { x: -24, y: 4, rx: 9, ry: 6 },
  { x: -4, y: 5, rx: 10, ry: 6.5 },
  { x: 16, y: 4, rx: 9, ry: 6 },
  { x: -12, y: -4, rx: 9, ry: 6 },
  { x: 8, y: -4, rx: 9, ry: 6 },
  { x: -2, y: -12, rx: 8.5, ry: 5.5 },
];

export const TasbihSceneCanvas = memo(function TasbihSceneCanvas({
  activeDhikr,
  showTransliteration = true,
  showTranslation = true,
  isArabic = true,
  onIncrement,
  onOpenPicker,
  onChangeTarget,
  onOpenAddModal,
}: TasbihSceneCanvasProps) {
  const theme = useTheme();
  const isGolden = theme.mode === 'golden';
  const isDark = theme.mode === 'dark';

  const count = activeDhikr.count;
  const target = Math.max(1, activeDhikr.targetCount);
  const progress = Math.min(1, count / target);
  const pct = Math.round(progress * 100);
  const visiblePebbles = count === 0 ? 0 : Math.max(1, Math.round(progress * PEBBLE_LAYOUT.length));

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const dropAnim = useRef(new Animated.Value(0)).current;
  const dropOpacity = useRef(new Animated.Value(0)).current;
  const prevCountRef = useRef(count);

  useEffect(() => {
    if (count > prevCountRef.current) {
      scaleAnim.setValue(0.95);
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 260,
        friction: 14,
        useNativeDriver: true,
      }).start();

      dropAnim.setValue(0);
      dropOpacity.setValue(1);
      Animated.parallel([
        Animated.timing(dropAnim, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(dropOpacity, {
          toValue: 0,
          duration: 420,
          useNativeDriver: true,
        }),
      ]).start();
    }
    prevCountRef.current = count;
  }, [count, scaleAnim, dropAnim, dropOpacity]);

  const palette = useMemo(() => {
    if (isGolden) {
      return {
        skyTop: '#0E0B05',
        skyMid: '#1C160A',
        skyBottom: '#2B200D',
        orbColor: '#F5C451',
        orbGlow: 'rgba(245, 196, 81, 0.35)',
        duneBack: '#261D0B',
        duneFront: '#1A1307',
        bowlRim: '#D4A853',
        bowlBody: '#2D2210',
        pebbleFill: '#F5C451',
        pebbleShade: '#A87E2F',
        accent: '#F5C451',
        cardBg: 'rgba(26, 22, 12, 0.86)',
        cardBorder: 'rgba(212, 168, 83, 0.45)',
        countColor: '#FFF7DF',
        subColor: '#F5C451',
      };
    }
    if (isDark) {
      return {
        skyTop: '#131826',
        skyMid: '#1C253B',
        skyBottom: '#25314D',
        orbColor: '#D4A853',
        orbGlow: 'rgba(212, 168, 83, 0.28)',
        duneBack: '#1B253A',
        duneFront: '#141C2E',
        bowlRim: '#D4A853',
        bowlBody: '#222B42',
        pebbleFill: '#D4A853',
        pebbleShade: '#8C6A25',
        accent: '#D4A853',
        cardBg: 'rgba(29, 36, 54, 0.85)',
        cardBorder: 'rgba(212, 168, 83, 0.32)',
        countColor: '#FFFFFF',
        subColor: '#B9C3BD',
      };
    }
    return {
      skyTop: '#EFE4D2',
      skyMid: '#F5ECE0',
      skyBottom: '#E6D4BC',
      orbColor: '#D4A853',
      orbGlow: 'rgba(212, 168, 83, 0.32)',
      duneBack: '#D6BE9E',
      duneFront: '#C7A983',
      bowlRim: '#1B4332',
      bowlBody: '#275943',
      pebbleFill: '#1B4332',
      pebbleShade: '#D4A853',
      accent: '#B95729',
      cardBg: 'rgba(255, 253, 249, 0.88)',
      cardBorder: 'rgba(27, 67, 50, 0.22)',
      countColor: '#173B2D',
      subColor: '#5D6F66',
    };
  }, [isGolden, isDark]);

  const { width: winWidth } = useWindowDimensions();
  const width = Math.max(300, Math.round(winWidth - 26));
  const sceneHeight = 350;
  const bowlCenterX = width / 2;
  const bowlCenterY = sceneHeight - 44;

  const dropTranslateY = dropAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-68, 8],
  });

  return (
    <View
      style={[
        styles.wrapper,
        {
          borderColor: palette.cardBorder,
          backgroundColor: palette.skyTop,
        },
      ]}
    >
      {/* Top Bar Inside Scene */}
      <View style={styles.topControls}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onOpenPicker}
          style={[
            styles.dhikrChip,
            {
              backgroundColor: palette.cardBg,
              borderColor: palette.cardBorder,
            },
          ]}
        >
          <Sparkles size={13} color={palette.accent} />
          <Text
            style={[styles.dhikrChipText, { color: palette.countColor }, androidTextFix]}
            numberOfLines={1}
          >
            {activeDhikr.arabicText}
          </Text>
          <ChevronDown size={14} color={palette.subColor} />
        </TouchableOpacity>

        <View style={styles.topRightActions}>
          {onChangeTarget && (
            <View
              style={[
                styles.targetQuickRow,
                { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
              ]}
            >
              {TARGET_QUICK_PRESETS.map((preset) => {
                const selected = target === preset;
                return (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => onChangeTarget(preset)}
                    style={[
                      styles.targetPill,
                      selected && { backgroundColor: palette.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.targetPillText,
                        {
                          color: selected
                            ? isGolden || isDark
                              ? '#120F08'
                              : '#FFFFFF'
                            : palette.subColor,
                        },
                      ]}
                    >
                      {preset}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
          {onOpenAddModal && (
            <TouchableOpacity
              onPress={onOpenAddModal}
              style={[
                styles.addBtn,
                { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
              ]}
              accessibilityLabel={isArabic ? 'إضافة تسبيح' : 'Add Dhikr'}
            >
              <Plus size={16} color={palette.accent} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Interactive SVG Sanctuary Canvas */}
      <Pressable
        onPress={onIncrement}
        style={styles.tapSurface}
        accessibilityRole="button"
        accessibilityLabel={`${activeDhikr.arabicText} ${count} / ${target}`}
      >
        <Svg
          width={width}
          height={sceneHeight}
          viewBox={`0 0 ${width} ${sceneHeight}`}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <SvgLinearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={palette.skyTop} />
              <Stop offset="0.58" stopColor={palette.skyMid} />
              <Stop offset="1" stopColor={palette.skyBottom} />
            </SvgLinearGradient>
            <RadialGradient id="orbAura" cx="50%" cy="34%" r="42%">
              <Stop offset="0" stopColor={palette.orbColor} stopOpacity="0.34" />
              <Stop offset="1" stopColor={palette.orbColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          <Rect x={0} y={0} width={width} height={sceneHeight} fill="url(#skyGrad)" />
          <Circle cx={width / 2} cy={104} r={120} fill="url(#orbAura)" />

          {/* Subtle crescent/sun emblem */}
          <Circle
            cx={width * 0.8}
            cy={46}
            r={16}
            fill={palette.orbColor}
            opacity={isGolden ? 0.85 : 0.72}
          />
          {isDark || isGolden ? (
            <Circle cx={width * 0.8 + 6} cy={42} r={14} fill={palette.skyTop} />
          ) : null}

          {/* Dunes horizon */}
          <Path
            d={`M0,${sceneHeight - 86} Q${width * 0.28},${sceneHeight - 118} ${width * 0.56},${sceneHeight - 84} T${width},${sceneHeight - 92} L${width},${sceneHeight} L0,${sceneHeight} Z`}
            fill={palette.duneBack}
          />
          <Path
            d={`M0,${sceneHeight - 60} Q${width * 0.35},${sceneHeight - 82} ${width * 0.7},${sceneHeight - 56} T${width},${sceneHeight - 66} L${width},${sceneHeight} L0,${sceneHeight} Z`}
            fill={palette.duneFront}
          />

          {/* Pebble Mound Inside Bowl */}
          {PEBBLE_LAYOUT.slice(0, visiblePebbles).map((p, idx) => (
            <Ellipse
              key={idx}
              cx={bowlCenterX + p.x}
              cy={bowlCenterY - 8 + p.y * 0.55}
              rx={p.rx}
              ry={p.ry}
              fill={idx % 2 === 0 ? palette.pebbleFill : palette.pebbleShade}
              stroke="rgba(0,0,0,0.22)"
              strokeWidth={1}
            />
          ))}

          {/* Sanctuary Alabaster / Bronze Bowl */}
          <Path
            d={`M${bowlCenterX - 66},${bowlCenterY - 4} Q${bowlCenterX},${bowlCenterY + 54} ${bowlCenterX + 66},${bowlCenterY - 4} Q${bowlCenterX},${bowlCenterY + 12} ${bowlCenterX - 66},${bowlCenterY - 4} Z`}
            fill={palette.bowlBody}
            stroke={palette.bowlRim}
            strokeWidth={2}
          />
          <Ellipse
            cx={bowlCenterX}
            cy={bowlCenterY - 4}
            rx={66}
            ry={11}
            fill="none"
            stroke={palette.bowlRim}
            strokeWidth={2}
          />
        </Svg>

        {/* Falling Animated Bead */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.fallingBead,
            {
              backgroundColor: palette.orbColor,
              opacity: dropOpacity,
              transform: [{ translateY: dropTranslateY }],
            },
          ]}
        />

        {/* Center Dhikr Headline & Counter */}
        <Animated.View
          style={[
            styles.centerDisplay,
            { transform: [{ scale: scaleAnim }] },
          ]}
        >
          <Text
            style={[styles.arabicMain, { color: palette.countColor }, androidTextFix]}
          >
            {activeDhikr.arabicText}
          </Text>

          {showTransliteration && activeDhikr.transliteration ? (
            <Text
              style={[styles.translitText, { color: palette.subColor }, androidTextFix]}
              numberOfLines={1}
            >
              {activeDhikr.transliteration}
            </Text>
          ) : null}

          {showTranslation && activeDhikr.translation ? (
            <Text
              style={[styles.translationText, { color: palette.subColor }, androidTextFix]}
              numberOfLines={2}
            >
              {activeDhikr.translation}
            </Text>
          ) : null}

          <View style={styles.counterCluster}>
            <Text style={[styles.countNumber, { color: palette.countColor }]}>
              {count}
            </Text>
            <Text style={[styles.targetSlash, { color: palette.subColor }]}>
              / {target}
            </Text>
          </View>

          <View style={styles.progressBadgeRow}>
            <View
              style={[
                styles.progressTrack,
                {
                  backgroundColor: isDark || isGolden
                    ? 'rgba(255,255,255,0.12)'
                    : 'rgba(27,67,50,0.14)',
                },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  { width: `${pct}%`, backgroundColor: palette.accent },
                ]}
              />
            </View>
            <Text style={[styles.pctText, { color: palette.accent }]}>
              {pct}%
            </Text>
            {count >= target && (
              <View style={[styles.doneTag, { backgroundColor: palette.accent }]}>
                <Check size={11} color={isDark || isGolden ? '#120F08' : '#FFFFFF'} />
              </View>
            )}
          </View>

          <Text style={[styles.tapHint, { color: palette.subColor }, androidTextFix]}>
            {isArabic ? 'اضغط في أي مكان للتسبيح' : 'Tap anywhere to count'}
          </Text>
        </Animated.View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 350,
  },
  topControls: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dhikrChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '52%',
  },
  dhikrChipText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  targetQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  targetPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  targetPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapSurface: {
    minHeight: 350,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 52,
    paddingBottom: 94,
    paddingHorizontal: 20,
  },
  fallingBead: {
    position: 'absolute',
    bottom: 70,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  centerDisplay: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
    gap: 4,
  },
  arabicMain: {
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 44,
  },
  translitText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  translationText: {
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 280,
    opacity: 0.85,
  },
  counterCluster: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 6,
  },
  countNumber: {
    fontSize: 54,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    lineHeight: 60,
  },
  targetSlash: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    width: 190,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  pctText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  doneTag: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapHint: {
    fontSize: 11,
    marginTop: 6,
    opacity: 0.78,
  },
});

export default TasbihSceneCanvas;

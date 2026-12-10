import { memo, useEffect, useMemo, useRef } from 'react';
import {
  Animated,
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
  LinearGradient as SvgLinearGradient,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeProvider';
import type { TasbihItem } from '@/hooks/useTasbihStore';
import { androidTextFix } from '@/utils/androidOptimizations';

interface TasbihSceneCanvasProps {
  activeDhikr: TasbihItem;
  dhikrList?: TasbihItem[];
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

// مسار قوس تقدم يبدأ من الأعلى (12) ويجري باتجاه عقارب الساعة
const progressArcPath = (cx: number, cy: number, r: number, p: number): string => {
  if (p <= 0) return '';
  if (p >= 1) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}`;
  }
  const ang = -90 + 360 * p;
  const rad = (ang * Math.PI) / 180;
  const ex = cx + r * Math.cos(rad);
  const ey = cy + r * Math.sin(rad);
  const large = p > 0.5 ? 1 : 0;
  return `M ${cx} ${cy - r} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
};

// نجوم ثابتة موزعة في السماء (نسب من العرض/الارتفاع)
const STARS: Array<{ x: number; y: number; r: number; o: number }> = [
  { x: 0.08, y: 0.14, r: 1.6, o: 0.7 },
  { x: 0.16, y: 0.32, r: 1.2, o: 0.5 },
  { x: 0.24, y: 0.1, r: 1.4, o: 0.6 },
  { x: 0.32, y: 0.24, r: 1.1, o: 0.45 },
  { x: 0.42, y: 0.08, r: 1.5, o: 0.65 },
  { x: 0.5, y: 0.2, r: 1.2, o: 0.5 },
  { x: 0.58, y: 0.12, r: 1.7, o: 0.75 },
  { x: 0.66, y: 0.3, r: 1.1, o: 0.4 },
  { x: 0.74, y: 0.18, r: 1.4, o: 0.6 },
  { x: 0.88, y: 0.3, r: 1.3, o: 0.55 },
  { x: 0.94, y: 0.12, r: 1.5, o: 0.7 },
  { x: 0.7, y: 0.44, r: 1.1, o: 0.4 },
  { x: 0.06, y: 0.46, r: 1.3, o: 0.5 },
  { x: 0.36, y: 0.4, r: 1.0, o: 0.35 },
];

// حبات المسبحة على قطر مائل (المنطقة اليسرى السفلية)
const BEAD_TS_XS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

function dhikrCategoryLabel(item: TasbihItem): string {
  const ar = item.arabicText || '';
  if (ar.includes('إلا الله') || ar.includes('الا الله')) return 'TAHLIL';
  if (ar.includes('سبحان')) return 'TASBIH';
  if (ar.includes('الحمد')) return 'TAHMID';
  if (ar.includes('أكبر') || ar.includes('اكبر')) return 'TAKBIR';
  if (item.category === 'morning') return 'MORNING';
  if (item.category === 'evening') return 'EVENING';
  if (item.category === 'after-prayer') return 'AFTER PRAYER';
  if (item.category === 'custom') return 'DHIKR';
  return 'TASBIH';
}

export const TasbihSceneCanvas = memo(function TasbihSceneCanvas({
  activeDhikr,
  showTransliteration = true,
  showTranslation = true,
  isArabic = true,
  onIncrement,
  onChangeTarget,
}: TasbihSceneCanvasProps) {
  const theme = useTheme();
  const isGolden = theme.mode === 'golden';
  const isDark = theme.mode === 'dark';

  const count = activeDhikr.count;
  const target = Math.max(1, activeDhikr.targetCount);
  const isComplete = count >= target;
  const progress = Math.min(1, count / target);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const prevCountRef = useRef(count);

  useEffect(() => {
    if (count > prevCountRef.current) {
      scaleAnim.setValue(0.96);
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 260,
        friction: 14,
        useNativeDriver: true,
      }).start();
    }
    prevCountRef.current = count;
  }, [count, scaleAnim]);

  const palette = useMemo(() => {
    if (isGolden) {
      return {
        skyTop: '#0E0B05',
        skyMid: '#1C160A',
        skyBottom: '#2B200D',
        gold: '#F5C451',
        goldSoft: 'rgba(245, 196, 81, 0.55)',
        star: '#F5E6BF',
        moon: '#F5C451',
        moonCut: '#0E0B05',
        mountainBack: '#241B0A',
        mountainFront: '#191207',
        cardInner: 'rgba(26, 22, 12, 0.92)',
        ringTrack: 'rgba(245, 196, 81, 0.25)',
        beadFill: '#E0A463',
        beadShade: '#9C6B33',
        title: '#FFF7DF',
        sub: '#E8D5A4',
        chipBg: 'rgba(26, 22, 12, 0.9)',
        chipBorder: 'rgba(212, 168, 83, 0.4)',
        chipText: '#F5C451',
        characterThobe: '#F5EFE0',
        characterSkin: '#D9A56B',
      };
    }
    if (isDark) {
      return {
        skyTop: '#141B2B',
        skyMid: '#1C2739',
        skyBottom: '#26334D',
        gold: '#D4A853',
        goldSoft: 'rgba(212, 168, 83, 0.5)',
        star: '#E8E4D5',
        moon: '#F0D9A0',
        moonCut: '#141B2B',
        mountainBack: '#1F2B44',
        mountainFront: '#172033',
        cardInner: 'rgba(30, 39, 58, 0.92)',
        ringTrack: 'rgba(212, 168, 83, 0.22)',
        beadFill: '#C9804E',
        beadShade: '#8F5A32',
        title: '#FFFFFF',
        sub: '#A9B4C4',
        chipBg: 'rgba(24, 32, 48, 0.92)',
        chipBorder: 'rgba(212, 168, 83, 0.35)',
        chipText: '#D4A853',
        characterThobe: '#F2EDE2',
        characterSkin: '#D9A56B',
      };
    }
    return {
      skyTop: '#EFE4D2',
      skyMid: '#F5ECE0',
      skyBottom: '#E6D4BC',
      gold: '#B95729',
      goldSoft: 'rgba(185, 87, 41, 0.5)',
      star: '#8C7A5C',
      moon: '#D4A853',
      moonCut: '#EFE4D2',
      mountainBack: '#D6BE9E',
      mountainFront: '#C7A983',
      cardInner: 'rgba(255, 253, 249, 0.92)',
      ringTrack: 'rgba(27, 67, 50, 0.2)',
      beadFill: '#C9804E',
      beadShade: '#8F5A32',
      title: '#173B2D',
      sub: '#5D6F66',
      chipBg: 'rgba(255, 253, 249, 0.92)',
      chipBorder: 'rgba(27, 67, 50, 0.25)',
      chipText: '#B95729',
      characterThobe: '#FFFFFF',
      characterSkin: '#D9A56B',
    };
  }, [isGolden, isDark]);

  const { width: winWidth } = useWindowDimensions();
  const width = Math.max(300, Math.round(winWidth - 26));
  const sceneHeight = 560;

  const ringR = 44;

  const beadStartX = 26;
  const beadStartY = sceneHeight - 218;
  const beadStepX = 21;
  const beadStepY = 4.5;

  return (
    <View
      style={[
        styles.wrapper,
        {
          borderColor: palette.chipBorder,
          backgroundColor: palette.skyTop,
        },
      ]}
    >
      {/* سماء المشهد الليلية */}
      <Svg
        width={width}
        height={sceneHeight}
        viewBox={`0 0 ${width} ${sceneHeight}`}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <SvgLinearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={palette.skyTop} />
            <Stop offset="0.6" stopColor={palette.skyMid} />
            <Stop offset="1" stopColor={palette.skyBottom} />
          </SvgLinearGradient>
          <RadialGradient id="moonAura" cx="82%" cy="12%" r="30%">
            <Stop offset="0" stopColor={palette.moon} stopOpacity="0.22" />
            <Stop offset="1" stopColor={palette.moon} stopOpacity="0" />
          </RadialGradient>
        </Defs>

        <Rect x={0} y={0} width={width} height={sceneHeight} fill="url(#nightSky)" />
        <Rect x={0} y={0} width={width} height={sceneHeight} fill="url(#moonAura)" />

        {/* النجوم */}
        {STARS.map((s, i) => (
          <Circle
            key={i}
            cx={s.x * width}
            cy={s.y * sceneHeight}
            r={s.r}
            fill={palette.star}
            opacity={s.o}
          />
        ))}
        {/* نجمة متلألئة (معين) */}
        <Path
          d={`M${width * 0.62},${sceneHeight * 0.16} l3,6 6,3 -6,3 -3,6 -3,-6 -6,-3 6,-3 Z`}
          fill={palette.gold}
          opacity={0.85}
        />

        {/* الهلال */}
        <Circle cx={width * 0.84} cy={sceneHeight * 0.12} r={17} fill={palette.moon} />
        <Circle cx={width * 0.84 + 8} cy={sceneHeight * 0.12 - 5} r={15} fill={palette.moonCut} />

        {/* المسبحة النحاسية (تختفي أثناء الاحتفال لإبراز الشخصية) */}
        {!isComplete && BEAD_TS_XS.map((i) => {
          const cx = beadStartX + i * beadStepX;
          const cy = beadStartY + i * beadStepY;
          return (
            <Circle
              key={`bead-${i}`}
              cx={cx}
              cy={cy}
              r={9 - i * 0.25}
              fill={i % 2 === 0 ? palette.beadFill : palette.beadShade}
              stroke="rgba(0,0,0,0.25)"
              strokeWidth={0.8}
            />
          );
        })}
        {!isComplete && (
          <>
            <Path
              d={`M${beadStartX + BEAD_TS_XS.length * beadStepX},${beadStartY + BEAD_TS_XS.length * beadStepY} q26,8 30,26`}
              fill="none"
              stroke={palette.beadShade}
              strokeWidth={1.6}
            />
            <Circle
              cx={beadStartX + BEAD_TS_XS.length * beadStepX + 30}
              cy={beadStartY + BEAD_TS_XS.length * beadStepY + 26}
              r={3.4}
              fill={palette.beadFill}
            />
          </>
        )}

        {/* الجبال */}
        <Path
          d={`M0,${sceneHeight - 96} L${width * 0.18},${sceneHeight - 168} L${width * 0.34},${sceneHeight - 104} L${width * 0.5},${sceneHeight - 150} L${width * 0.66},${sceneHeight - 100} L${width * 0.84},${sceneHeight - 158} L${width},${sceneHeight - 98} L${width},${sceneHeight} L0,${sceneHeight} Z`}
          fill={palette.mountainBack}
        />
        <Path
          d={`M0,${sceneHeight - 52} Q${width * 0.3},${sceneHeight - 96} ${width * 0.55},${sceneHeight - 58} T${width},${sceneHeight - 66} L${width},${sceneHeight} L0,${sceneHeight} Z`}
          fill={palette.mountainFront}
        />

        {/* الشخصية الاحتفالية عند إتمام الهدف */}
        {isComplete ? (
          <G>
            {/* النجمة فوق الرأس */}
            <Path
              d={`M${width * 0.52},${sceneHeight - 208} l2.6,5.4 5.8,0.8 -4.2,4 1,5.8 -5.2,-2.8 -5.2,2.8 1,-5.8 -4.2,-4 5.8,-0.8 Z`}
              fill={palette.gold}
            />
            {/* الذراعان مرفوعتان */}
            <Path
              d={`M${width * 0.52 - 14},${sceneHeight - 174} L${width * 0.52 - 26},${sceneHeight - 192}`}
              stroke={palette.characterThobe}
              strokeWidth={7}
              strokeLinecap="round"
            />
            <Path
              d={`M${width * 0.52 + 14},${sceneHeight - 174} L${width * 0.52 + 26},${sceneHeight - 192}`}
              stroke={palette.characterThobe}
              strokeWidth={7}
              strokeLinecap="round"
            />
            <Circle cx={width * 0.52 - 27} cy={sceneHeight - 194} r={4} fill={palette.characterSkin} />
            <Circle cx={width * 0.52 + 27} cy={sceneHeight - 194} r={4} fill={palette.characterSkin} />
            {/* الثوب */}
            <Path
              d={`M${width * 0.52 - 15},${sceneHeight - 176} L${width * 0.52 + 15},${sceneHeight - 176} L${width * 0.52 + 20},${sceneHeight - 108} L${width * 0.52 - 20},${sceneHeight - 108} Z`}
              fill={palette.characterThobe}
            />
            {/* الرأس والغترة */}
            <Circle cx={width * 0.52} cy={sceneHeight - 186} r={9} fill={palette.characterSkin} />
            <Path
              d={`M${width * 0.52 - 10},${sceneHeight - 188} a10,9 0 0 1 20,0 l-2,5 a12,7 0 0 0 -16,0 Z`}
              fill={palette.characterThobe}
            />
            <Rect
              x={width * 0.52 - 10}
              y={sceneHeight - 190}
              width={20}
              height={3.4}
              rx={1.7}
              fill={palette.mountainFront}
            />
          </G>
        ) : null}
      </Svg>

      {/* سطح النقر للتسبيح */}
      <Pressable
        onPress={onIncrement}
        style={styles.tapSurface}
        accessibilityRole="button"
        accessibilityLabel={`${activeDhikr.arabicText} ${count} / ${target}`}
      >
        {/* سطر التصنيف والعدّ أعلى المنتصف */}
        <View style={styles.categoryRow} pointerEvents="none">
          <Text style={[styles.categoryText, { color: palette.sub }]}>
            {count} / {target}
          </Text>
          <Text style={[styles.categoryDot, { color: palette.goldSoft }]}>·</Text>
          <Text style={[styles.categoryLabel, { color: palette.gold }]}>
            {dhikrCategoryLabel(activeDhikr)}
          </Text>
        </View>

        {/* الذكر في المنتصف */}
        <Animated.View
          style={[styles.centerDisplay, { transform: [{ scale: scaleAnim }] }]}
          pointerEvents="none"
        >
          <Text style={[styles.arabicMain, { color: palette.title }, androidTextFix]}>
            {activeDhikr.arabicText}
          </Text>

          {/* زخرفة فاصلة ذهبية */}
          <View style={styles.ornamentRow}>
            <View style={[styles.ornamentLine, { backgroundColor: palette.goldSoft }]} />
            <View style={[styles.ornamentDiamond, { backgroundColor: palette.gold }]} />
            <View style={[styles.ornamentLine, { backgroundColor: palette.goldSoft }]} />
          </View>

          {showTransliteration && activeDhikr.transliteration ? (
            <Text style={[styles.translitText, { color: palette.gold }]} numberOfLines={1}>
              {activeDhikr.transliteration}
            </Text>
          ) : null}

          {showTranslation && activeDhikr.translation ? (
            <Text style={[styles.translationText, { color: palette.sub }]} numberOfLines={2}>
              {activeDhikr.translation}
            </Text>
          ) : null}
        </Animated.View>
      </Pressable>

      {/* رسالة الاحتفال أسفل المسبحة (يسار) */}
      {isComplete ? (
        <View style={styles.celebrationBlock} pointerEvents="none">
          <Text style={[styles.celebrationTitle, { color: palette.gold }, androidTextFix]}>
            {isArabic ? 'تَقَبَّلَ اللهُ مِنَّا وَمِنْكُم' : 'May Allah accept it from us and you'}
          </Text>
          <Text style={[styles.celebrationSub, { color: palette.sub }, androidTextFix]}>
            {isArabic
              ? 'أتممت تسبيح اليوم بفضل الله'
              : 'You completed today’s dhikr, alhamdulillah'}
          </Text>
          <Text style={[styles.celebrationSub, { color: palette.sub }, androidTextFix]}>
            {isArabic ? 'وأتمم يومك مطمئنًا' : 'May it bring peace to your day'}
          </Text>
        </View>
      ) : (
        <View style={styles.celebrationBlock} pointerEvents="none">
          <Text style={[styles.celebrationTitle, { color: palette.goldSoft }, androidTextFix]}>
            {isArabic ? 'اضغط في أي مكان للتسبيح' : 'Tap anywhere to count'}
          </Text>
        </View>
      )}

      {/* حلقة العدّ (يمين) + الأهداف السريعة */}
      <View style={styles.ringCluster} pointerEvents="box-none">
        <View style={styles.ringWrap} pointerEvents="none">
          <Svg width={ringR * 2 + 22} height={ringR * 2 + 22}>
            <Defs>
              <SvgLinearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={palette.gold} />
                <Stop offset="1" stopColor={palette.beadFill} />
              </SvgLinearGradient>
            </Defs>
            <Circle
              cx={ringR + 11}
              cy={ringR + 11}
              r={ringR}
              fill="none"
              stroke="url(#ringGrad)"
              strokeWidth={3}
              strokeDasharray="4 5"
              strokeLinecap="round"
            />
            <Circle
              cx={ringR + 11}
              cy={ringR + 11}
              r={ringR - 9}
              fill={palette.cardInner}
              stroke={palette.goldSoft}
              strokeWidth={1}
            />
            {/* قوس التقدم من الأعلى باتجاه عقارب الساعة */}
            <Path
              d={progressArcPath(ringR + 11, ringR + 11, ringR, progress)}
              fill="none"
              stroke={palette.gold}
              strokeWidth={3}
              strokeLinecap="round"
            />
          </Svg>
          <View style={styles.ringTextWrap}>
            <Text style={[styles.ringCount, { color: palette.title }]}>{count}</Text>
            <Text style={[styles.ringTarget, { color: palette.sub }]}>/{target}</Text>
          </View>
        </View>

        <View style={styles.presetRow}>
          {TARGET_QUICK_PRESETS.map((preset) => {
            const selected = target === preset;
            return (
              <TouchableOpacity
                key={preset}
                onPress={() => onChangeTarget?.(preset)}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: selected ? palette.gold : palette.chipBg,
                    borderColor: palette.chipBorder,
                  },
                ]}
              >
                {selected && target === preset && count >= preset ? (
                  <Check size={12} color={isDark || isGolden ? '#141B2B' : '#FFFFFF'} />
                ) : (
                  <Text
                    style={[
                      styles.presetText,
                      { color: selected ? (isDark || isGolden ? '#141B2B' : '#FFFFFF') : palette.chipText },
                    ]}
                  >
                    {preset}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
    height: 560,
  },
  tapSurface: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingTop: 44,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  categoryDot: {
    fontSize: 12,
    fontWeight: '900',
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
  },
  centerDisplay: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  arabicMain: {
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 48,
  },
  ornamentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ornamentLine: {
    width: 44,
    height: 1,
  },
  ornamentDiamond: {
    width: 7,
    height: 7,
    transform: [{ rotate: '45deg' }],
    borderRadius: 1.5,
  },
  translitText: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  translationText: {
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 280,
  },
  celebrationBlock: {
    position: 'absolute',
    left: 20,
    bottom: 215,
    maxWidth: 190,
    gap: 2,
  },
  celebrationTitle: {
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'right',
  },
  celebrationSub: {
    fontSize: 11,
    textAlign: 'right',
    opacity: 0.9,
  },
  ringCluster: {
    position: 'absolute',
    right: 16,
    bottom: 34,
    alignItems: 'center',
    gap: 10,
  },
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringTextWrap: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCount: {
    fontSize: 26,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    lineHeight: 30,
  },
  ringTarget: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  presetChip: {
    minWidth: 38,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});

export default TasbihSceneCanvas;

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useFonts } from 'expo-font';
import { Amiri_700Bold } from '@expo-google-fonts/amiri/700Bold';
import { Montserrat_500Medium } from '@expo-google-fonts/montserrat/500Medium';
import { Montserrat_700Bold } from '@expo-google-fonts/montserrat/700Bold';
import { useTheme } from '@/theme/ThemeProvider';
import type { TasbihItem } from '@/hooks/useTasbihStore';

interface TasbihSceneCanvasProps {
  activeDhikr: TasbihItem;
  showTransliteration?: boolean;
  showTranslation?: boolean;
  isArabic?: boolean;
  topInset: number;
  bottomInset: number;
  onIncrement: () => void;
  onOpenPicker: () => void;
}

function getCategoryLabel(dhikr: TasbihItem): string {
  const tr = dhikr.transliteration.toLowerCase();
  if (tr.includes('astaghfir') || dhikr.arabicText.includes('أستغفر')) return 'ISTIGHFAR';
  if (tr.includes('subhan') || dhikr.arabicText.includes('سبحان')) return 'TASBIH';
  if (tr.includes('alhamd') || dhikr.arabicText.includes('الحمد')) return 'TAHMID';
  if (tr.includes('akbar') || dhikr.arabicText.includes('أكبر')) return 'TAKBIR';
  if (tr.includes('ilaha') || dhikr.arabicText.includes('إله')) return 'TAHLIL';
  return 'DHIKR';
}

const DAY = {
  ink: '#371C0D', rust: '#A9481C', sub: '#6B3D26', pillText: '#5C4033',
  sky: ['#FDEFDF', '#FBD9B5', '#F3B682', '#E69A61'], ground: ['#D9874D', '#A95A27'], hill: '#DF8F55',
  chip: 'rgba(255, 249, 240, 0.75)', chipBorder: '#D5B7A2', ringBg: '#FBF0E2', ringBorder: '#7A3414', track: '#E4D2C0',
  back: '#6E4930', face: '#FBE3CB', ball: ['#8A817C', '#2E2826', '#0E0B0A'],
};
// ليل الصحراء: السماء العليا بلون خلفية بقية الشاشات
const NIGHT: typeof DAY = {
  ink: '#FBEBD9', rust: '#F09A66', sub: '#D5B7A2', pillText: '#EBD3C0',
  sky: ['#1A100C', '#24150E', '#3D2215', '#5A3019'], ground: ['#4A2814', '#24130A'], hill: '#4F2A17',
  chip: 'rgba(39, 25, 18, 0.82)', chipBorder: '#6B4433', ringBg: '#271912', ringBorder: '#C4603A', track: '#4A3024',
  back: '#B08568', face: '#371C0D', ball: ['#E8D5C4', '#A89080', '#5E4A3E'],
};

/** كومة كرات الذنوب بإحداثيات التصميم (720×1242)، من الأسفل إلى الأعلى. */
const BALLS = [17, 16, 15, 15, 14, 13, 12, 11, 8].flatMap((n, row) =>
  Array.from({ length: n }, (_, i) => ({ x: 360 - ((n - 1) * 15.8) / 2 + i * 15.8, y: 886 - row * 14 })),
);

const BEADS = Array.from({ length: 9 }, (_, i) => ({ x: -20 + i * 37.4, y: 396 + i * 9.4 }));

const STONES = [[6, 36], [20, 28], [30, 40], [42, 52], [63, 44], [70, 24], [83, 70], [48, 72]].map(([x = 0, dy = 0]) => ({ px: x / 100, dy }));

interface LayerProps {
  w: number;
  h: number;
  s: number;
  ox: number;
  oy: number;
}

/** الخلفية الثابتة: لا يُعاد رسمها مع كل تسبيحة */
const SceneBackdrop = memo(function SceneBackdrop({ w, h, s, ox, oy, dark }: LayerProps & { dark: boolean }) {
  const c = dark ? NIGHT : DAY;
  const X = (v: number) => ox + v * s;
  const Y = (v: number) => oy + v * s;
  const horizon = Y(1100);
  const tuft = 15 * Math.max(s, 0.3);
  return (
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c.sky[0]} />
                <Stop offset="0.3" stopColor={c.sky[1]} />
                <Stop offset="0.65" stopColor={c.sky[2]} />
                <Stop offset="1" stopColor={c.sky[3]} />
              </LinearGradient>
              <LinearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c.ground[0]} />
                <Stop offset="1" stopColor={c.ground[1]} />
              </LinearGradient>
              <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect width={w} height={h} fill="url(#sky)" />
            <Circle cx={X(605)} cy={Y(135)} r={120 * s} fill="url(#glow)" />
            <Path
              transform={`translate(${X(605)} ${Y(135)}) scale(${s})`}
              d="M-8,-35 C-30,-28 -41,-8 -36,12 C-30,36 0,45 30,18 C4,26 -18,12 -20,-8 C-21,-20 -16,-29 -8,-35 Z"
              fill="#FBDDB4"
            />
            <Path
              d={`M0,${horizon - 45 * s} Q${w * 0.18},${horizon - 38 * s} ${w * 0.4},${horizon - 18 * s} T${w * 0.78},${horizon - 70 * s} Q${w * 0.9},${horizon - 58 * s} ${w},${horizon - 45 * s} L${w},${horizon} L0,${horizon} Z`}
              fill={c.hill}
              opacity={0.85}
            />
            <Rect y={horizon} width={w} height={Math.max(0, h - horizon)} fill="url(#ground)" />
            {Array.from({ length: Math.ceil(w / tuft) }, (_, i) => (
              <Line key={i} x1={i * tuft + 3} y1={horizon + 3} x2={i * tuft + 3 + ((i % 3) - 1) * 3} y2={horizon - (7 + (i % 4) * 3) * s} stroke="#A85C2B" strokeWidth={1} opacity={0.6} />
            ))}
            {STONES.map(({ px, dy }, i) => (
              <Ellipse key={i} cx={w * px} cy={horizon + dy * s} rx={9 * s} ry={3.5 * s} fill="#9C4F20" opacity={0.35} />
            ))}
          </Svg>
  );
});

const Beads = memo(function Beads({ w, h, s, ox, oy }: LayerProps) {
  const X = (v: number) => ox + v * s;
  const Y = (v: number) => oy + v * s;
  return (
            <Svg width={w} height={h}>
              <Defs>
                <RadialGradient id="pearl" cx="35%" cy="30%" r="75%">
                  <Stop offset="0" stopColor="#FFE9D6" />
                  <Stop offset="0.45" stopColor="#F09A66" />
                  <Stop offset="1" stopColor="#C4603A" />
                </RadialGradient>
              </Defs>
              <Path d={`M0,${Y(401)} L${X(285)},${Y(470)} Q${X(320)},${Y(476)} ${X(362)},${Y(472)}`} stroke="#A9713F" strokeWidth={2.5 * s} fill="none" />
              {BEADS.map((b, i) => (
                <Circle key={i} cx={X(b.x)} cy={Y(b.y)} r={17.5 * s} fill="url(#pearl)" />
              ))}
              <Circle cx={X(362)} cy={Y(472)} r={6 * s} fill="#B08A2E" />
            </Svg>
  );
});

export const TasbihSceneCanvas = memo(function TasbihSceneCanvas({
  activeDhikr,
  showTransliteration = true,
  showTranslation = true,
  isArabic = true,
  topInset,
  bottomInset,
  onIncrement,
  onOpenPicker,
}: TasbihSceneCanvasProps) {
  const dark = useTheme().isDarkLike;
  const c = dark ? NIGHT : DAY;
  const [fontsLoaded] = useFonts({ Amiri_700Bold, Montserrat_500Medium, Montserrat_700Bold });
  const [size, setSize] = useState({ w: 0, h: 0 });

  const count = activeDhikr.count;
  const target = Math.max(1, activeDhikr.targetCount);
  const progress = Math.min(1, count / target);
  const left = Math.ceil(BALLS.length * (1 - progress));

  const fall = useRef(new Animated.Value(1)).current;
  const slide = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const prev = useRef({ id: activeDhikr.id, count });

  useEffect(() => {
    const before = prev.current;
    prev.current = { id: activeDhikr.id, count };
    if (before.id !== activeDhikr.id || count <= before.count) return;
    fall.setValue(0);
    slide.setValue(-1);
    pop.setValue(1.12);
    Animated.parallel([
      Animated.timing(fall, { toValue: 1, duration: 620, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.spring(slide, { toValue: 0, tension: 180, friction: 12, useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, tension: 220, friction: 9, useNativeDriver: true }),
    ]).start();
  }, [activeDhikr.id, count, fall, slide, pop]);

  const balls = useMemo(
    () => BALLS.slice(0, left).map((b, i) => <Circle key={i} cx={b.x} cy={b.y} r={9.4} fill="url(#ball)" />),
    [left],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  const { w, h } = size;
  const usable = Math.max(1, h - topInset - bottomInset);
  const s = Math.min(w / 720, usable / 1215);
  const ox = (w - 720 * s) / 2;
  const oy = topInset + (usable - 1215 * s) / 2;
  const X = (v: number) => ox + v * s;
  const Y = (v: number) => oy + v * s;

  const font = (family: 'Montserrat_500Medium' | 'Montserrat_700Bold' | 'Amiri_700Bold'): TextStyle =>
    fontsLoaded ? { fontFamily: family } : { fontWeight: family === 'Montserrat_500Medium' ? '500' : '700' };
  const bold = font('Montserrat_700Bold');
  const medium = font('Montserrat_500Medium');

  const isIstighfar = /[أا]ستغفر/.test(activeDhikr.arabicText.replace(/[\u064B-\u065F\u0670]/g, ''));
  const title = isArabic ? activeDhikr.arabicText : getCategoryLabel(activeDhikr);

  // يستقيم ظهر الرجل قليلاً كلما خفّ الحمل
  const lift = Math.round(progress * 26);

  const center = (top: number, height: number) => ({
    position: 'absolute' as const,
    left: 0,
    right: 0,
    top: Y(top),
    height: height * s,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  });

  return (
    <View style={[styles.fill, { backgroundColor: c.sky[2] }]} onLayout={onLayout} testID="tasbih-scene">
      {w > 0 && (
        <>
          <SceneBackdrop w={w} h={h} s={s} ox={ox} oy={oy} dark={dark} />

          <Svg width={720 * s} height={1215 * s} viewBox="0 0 720 1215" style={{ position: 'absolute', left: ox, top: oy }}>
            <Defs>
              <RadialGradient id="ball" cx="35%" cy="30%" r="70%">
                <Stop offset="0" stopColor={c.ball[0]} />
                <Stop offset="0.35" stopColor={c.ball[1]} />
                <Stop offset="1" stopColor={c.ball[2]} />
              </RadialGradient>
              <LinearGradient id="bowl" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#9C7258" />
                <Stop offset="1" stopColor="#52321F" />
              </LinearGradient>
            </Defs>
            <Line x1={290} y1={289} x2={430} y2={289} stroke="#C79A7C" strokeWidth={1.5} />
            <Path d="M360,282 l7,7 -7,7 -7,-7 Z" fill="#DF8A60" />

            <Ellipse cx={345} cy={1104} rx={130} ry={11} fill="#6B3312" opacity={0.3} />
            {/* الساق الخلفية والذراع الخلفية */}
            <Path d={`M330,${975 - lift} L368,1038 L310,1099`} stroke={c.back} strokeWidth={15} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d={`M392,${956 - lift} L432,${985 - lift} L478,${942 - lift}`} stroke={c.back} strokeWidth={13} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <G transform={`translate(0 ${-lift})`}>
              {balls}
              <Path d="M217,890 Q360,912 503,890 C497,925 440,947 360,947 C280,947 223,925 217,890 Z" fill="url(#bowl)" stroke="#3D2314" strokeWidth={2} />
              <Path d="M217,890 Q360,912 503,890" stroke="#E2B58E" strokeWidth={3.5} fill="none" />
              <Path d="M354,945 L400,955 L476,940" stroke={c.ink} strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Circle cx={510} cy={947} r={27} fill={c.ink} />
              <Path
                d={progress >= 1 ? 'M511,936 q7,-7 14,-2 M516,954 q9,9 18,-3' : 'M513,938 L527,930 M517,961 q7,-9 16,-3'}
                stroke={c.face}
                strokeWidth={3}
                fill="none"
                strokeLinecap="round"
              />
              <Circle cx={519} cy={944} r={2.8} fill={c.face} />
            </G>
            <Path d={`M355,${950 - lift} L331,${974 - lift} L388,1029 L352,1099`} stroke={c.ink} strokeWidth={16} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>

          {/* المسبحة */}
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { transform: [{ translateX: Animated.multiply(slide, 37.4 * s) }, { translateY: Animated.multiply(slide, 9.4 * s) }] }]}
          >
            <Beads w={w} h={h} s={s} ox={ox} oy={oy} />
          </Animated.View>

          {/* كرة الذنب المتساقطة */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: X(268),
              top: Y(820 - lift),
              width: 19 * s,
              height: 19 * s,
              borderRadius: 10 * s,
              backgroundColor: '#1C1412',
              opacity: fall.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateX: fall.interpolate({ inputRange: [0, 1], outputRange: [0, -150 * s] }) },
                { translateY: fall.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, -60 * s, 265 * s] }) },
              ],
            }}
          />

          <View style={[center(95, 175), { paddingHorizontal: 30 * s }]}>
            <Text numberOfLines={2} adjustsFontSizeToFit style={[font('Amiri_700Bold'), { color: c.ink, textAlign: 'center', includeFontPadding: false }, { fontSize: 76 * s, lineHeight: 140 * s }]}>
              {activeDhikr.arabicText}
            </Text>
          </View>

          <View style={center(303, 90)}>
            {showTransliteration && (
              <Text numberOfLines={1} adjustsFontSizeToFit style={[bold, { color: c.ink, textAlign: 'center', includeFontPadding: false }, { fontSize: 40 * s, paddingHorizontal: 24 * s }]}>
                {activeDhikr.transliteration}
              </Text>
            )}
            {showTranslation && (
              <Text numberOfLines={1} adjustsFontSizeToFit style={[medium, { color: c.sub, includeFontPadding: false }, { fontSize: 20 * s, textAlign: 'center', paddingHorizontal: 30 * s }]}>
                {activeDhikr.translation.split(/(Allah)/).map((part, i) =>
                  part === 'Allah' ? (
                    <Text key={i} style={[bold, { color: c.rust }]}>{part}</Text>
                  ) : (
                    part
                  ),
                )}
              </Text>
            )}
          </View>

          <View style={{ position: 'absolute', left: X(47), top: Y(568), width: 340 * s, alignItems: 'flex-start' }}>
            <Text style={[bold, { color: c.ink, textAlign: 'center', includeFontPadding: false }, styles.start, { fontSize: 28 * s, lineHeight: 34 * s, width: 230 * s }]}>
              {count >= target ? (isArabic ? 'خفّ حملك' : 'Load lifted') : isArabic ? 'خفّف حملك' : 'Lighten your load'}
            </Text>
            <Text style={[medium, { color: c.sub, includeFontPadding: false }, styles.start, { fontSize: 17 * s, lineHeight: 24 * s, marginTop: 10 * s, width: 180 * s }]}>
              {isArabic
                ? `كل ${isIstighfar ? 'استغفار' : 'ذكر'} يُسقط عنك ذنباً`
                : `every ${isIstighfar ? 'istighfar' : 'dhikr'} knocks a sin away`}
            </Text>
          </View>

          <Animated.View
            style={[styles.ring, { backgroundColor: c.ringBg, borderColor: c.ringBorder, left: X(512), top: Y(561), width: 124 * s, height: 124 * s, borderRadius: 62 * s, borderWidth: 2.5 * s, transform: [{ scale: pop }] }]}
          >
            <Svg width={119 * s} height={119 * s} viewBox="0 0 119 119" style={StyleSheet.absoluteFill}>
              <Circle cx={59.5} cy={59.5} r={49} stroke={c.track} strokeWidth={6} fill="none" />
              {progress > 0 && (
                <Circle
                  cx={59.5}
                  cy={59.5}
                  r={49}
                  stroke={c.rust}
                  strokeWidth={6}
                  fill="none"
                  strokeDasharray={`${2 * Math.PI * 49}`}
                  strokeDashoffset={2 * Math.PI * 49 * (1 - progress)}
                  transform="rotate(-90 59.5 59.5)"
                />
              )}
            </Svg>
            <Text style={[bold, { color: c.ink, textAlign: 'center', includeFontPadding: false }, { fontSize: 38 * s, lineHeight: 44 * s }]}>{count}</Text>
            <Text style={[medium, { color: c.sub, includeFontPadding: false }, { fontSize: 13 * s }]}>/ {target}</Text>
          </Animated.View>

          <View style={center(899 - lift, 34)}>
            <Text style={[bold, styles.bowlText, { fontSize: 24 * s, letterSpacing: isArabic ? 0 : 6 * s }]}>
              {isArabic ? 'الذنوب' : 'SINS'}
            </Text>
          </View>

          <View style={center(1174, 34)}>
            <Text style={[bold, styles.road, { fontSize: 17 * s, letterSpacing: isArabic ? 0 : 8 * s }]}>
              {isArabic ? 'الطريق إلى الجنة' : 'road to jannah'}
            </Text>
          </View>

          {/* طبقة اللمس: أي مكان في الشاشة يعدّ */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onIncrement}
            accessibilityRole="button"
            accessibilityLabel={`${activeDhikr.arabicText} ${count} / ${target}`}
          />

          <View style={center(42, 46)} pointerEvents="box-none">
            <Pressable
              onPress={onOpenPicker}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isArabic ? 'اختر الذكر' : 'Select dhikr'}
              style={[styles.pill, { backgroundColor: c.chip, borderColor: c.chipBorder, height: 44 * s, borderRadius: 22 * s, paddingHorizontal: 22 * s, maxWidth: 440 * s }]}
            >
              <Text numberOfLines={1} style={[bold, { color: c.pillText, flexShrink: 1 }, { fontSize: 18 * s, letterSpacing: isArabic ? 0 : 3.5 * s }]}>
                {title}
              </Text>
              <Text style={[bold, { color: c.pillText, flexShrink: 1 }, { fontSize: 18 * s, letterSpacing: 3 * s, flexShrink: 0 }]}>
                {' · '}
                <Text style={{ color: c.rust }}>{count}</Text> / {target}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden', backgroundColor: '#F6C596' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 249, 240, 0.75)',
    borderWidth: 1.5,
    borderColor: '#D5B7A2',
  },
  start: { textAlign: 'left' },
  ring: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: '#7A3414',
    backgroundColor: '#FBF0E2',
  },
  bowlText: { color: '#FBEBD9' },
  road: { color: '#FCE6D2', opacity: 0.9 },
});

export default TasbihSceneCanvas;

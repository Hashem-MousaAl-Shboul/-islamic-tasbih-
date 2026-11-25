import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Polygon,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import {
  CheckCircle2,
  Compass as CompassIcon,
  Gauge,
  Info,
  MapPin,
  Navigation,
  Palette,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { ARROW_COLORS, DIAL_STYLES } from '@/constants/compassThemes';
import { PRAYER_META, PRAYER_ORDER, formatPrayerTime } from '@/constants/adhan';
import { QIBLA_CITY_PRESETS, useQibla } from '@/hooks/useQibla';
import { useAdhanStore } from '@/hooks/useAdhanStore';
import { useCompassStyleStore } from '@/hooks/useCompassStyleStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import CompassStylePicker from '@/components/CompassStylePicker';
import AdBanner from '@/components/AdBanner';
import {
  KAABA_LATITUDE,
  KAABA_LONGITUDE,
  formatDMSCoordinate,
  formatDecimalCoordinate,
  getCardinalDirectionLabel,
  normalizeAngle,
  type Coordinates,
} from '@/utils/qiblaUtils';
import { androidTextFix } from '@/utils/androidOptimizations';

function computeVectorMapLayout(
  location: Coordinates | null,
  distanceKm: number,
  bearing: number
) {
  const W = 300;
  const H = 148;
  const cx = W / 2;
  const cy = H / 2;

  if (!location || distanceKm < 35) {
    const angleRad = ((bearing - 90) * Math.PI) / 180;
    const offset = Math.min(34, Math.max(0, distanceKm * 0.9));
    const userX = Number((cx - offset * Math.cos(angleRad)).toFixed(1));
    const userY = Number((cy - offset * Math.sin(angleRad)).toFixed(1));
    return {
      userX,
      userY,
      kaabaX: cx,
      kaabaY: cy,
      ctrlX: (userX + cx) / 2,
      ctrlY: (userY + cy) / 2,
    };
  }

  const midLat = (location.latitude + KAABA_LATITUDE) / 2;
  const cosLat = Math.max(0.25, Math.cos((midLat * Math.PI) / 180));
  let dLng = KAABA_LONGITUDE - location.longitude;
  if (dLng > 180) dLng -= 360;
  if (dLng < -180) dLng += 360;
  const dLat = KAABA_LATITUDE - location.latitude;

  const rawDx = dLng * cosLat;
  const rawDy = -dLat;
  const scale = Math.min((W - 104) / Math.max(Math.abs(rawDx), 0.001), (H - 64) / Math.max(Math.abs(rawDy), 0.001));
  const halfDx = (rawDx * scale) / 2;
  const halfDy = (rawDy * scale) / 2;

  const userX = Number((cx - halfDx).toFixed(1));
  const userY = Number((cy - halfDy).toFixed(1));
  const kaabaX = Number((cx + halfDx).toFixed(1));
  const kaabaY = Number((cy + halfDy).toFixed(1));

  const dx = kaabaX - userX;
  const dy = kaabaY - userY;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const bend = Math.min(18, len * 0.14) * (ny <= 0 ? 1 : -1);

  return {
    userX,
    userY,
    kaabaX,
    kaabaY,
    ctrlX: Number(((userX + kaabaX) / 2 + nx * bend).toFixed(1)),
    ctrlY: Number(((userY + kaabaY) / 2 + ny * bend).toFixed(1)),
  };
}

export default function QiblaScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const window = useWindowDimensions();
  const { t, currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();
  const isGolden = theme.isGolden;
  const isDark = theme.isDarkLike;

  const [isFocused, setIsFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );
  const {
    location,
    selectedPresetId,
    cityNameAr,
    cityNameEn,
    qiblaBearing,
    distanceToKaaba,
    isAtKaaba,
    heading,
    manualHeading,
    hasOrientationSensor,
    relativeAngle,
    signedDelta,
    accuracy,
    isAligned,
    isLoadingLocation,
    refreshLocation,
    selectCityPreset,
    setCustomCoordinates,
    setManualHeading,
  } = useQibla({ watchHeading: isFocused });

  const { todayTimings, nextPrayer, settings: adhanSettings } = useAdhanStore();
  const { dialStyleId, arrowColorId } = useCompassStyleStore();
  const styleOpt = DIAL_STYLES[dialStyleId];
  const arrowOpt = ARROW_COLORS[arrowColorId];

  const [showStylePicker, setShowStylePicker] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showCoordEditor, setShowCoordEditor] = useState(false);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [coordError, setCoordError] = useState<string | null>(null);

  const compassSize = Math.min(window.width - 44, 300);
  const half = compassSize / 2;
  const accent = theme.secondary;

  const activeHeading = heading ?? manualHeading;
  const safeBearing = qiblaBearing ?? 0;
  const safeDistance = distanceToKaaba ?? 0;

  const [faceStart, faceEnd] = isGolden
    ? ['#1A160C', '#0B0A07']
    : isDark
      ? styleOpt.faceGradientDark
      : styleOpt.faceGradientLight;

  const displayCityName = isArabic ? cityNameAr : cityNameEn || cityNameAr;
  const cardinalLabel = getCardinalDirectionLabel(safeBearing, isArabic);

  const turnGuidance = useMemo(() => {
    if (!location) return t('findingQibla') || 'جاري تحديد اتجاه القبلة...';
    if (isAtKaaba) {
      return isArabic ? 'أنت في رحاب الكعبة المشرفة' : 'You are at the Holy Kaaba';
    }
    if (isAligned) {
      return t('facingQibla') || 'أنت متجه نحو القبلة الآن';
    }
    const degTurn = Math.round(Math.abs(signedDelta));
    if (signedDelta > 0) {
      return isArabic
        ? `أدر الهاتف ${degTurn}° يميناً نحو مكة`
        : `Turn ${degTurn}° right toward Makkah`;
    }
    return isArabic
      ? `أدر الهاتف ${degTurn}° يساراً نحو مكة`
      : `Turn ${degTurn}° left toward Makkah`;
  }, [location, isAtKaaba, isAligned, signedDelta, isArabic, t]);

  const mapLayout = useMemo(
    () => computeVectorMapLayout(location, safeDistance, safeBearing),
    [location, safeDistance, safeBearing]
  );

  const accuracyConfig = useMemo(() => {
    if (accuracy === 'high') {
      return { color: '#2D8B6F', label: t('accuracyHigh') || 'ممتازة', dots: 3 };
    }
    if (accuracy === 'medium') {
      return { color: '#D4A853', label: t('accuracyMedium') || 'جيدة', dots: 2 };
    }
    if (accuracy === 'low') {
      return { color: '#C84F4F', label: t('accuracyLow') || 'ضعيفة', dots: 1 };
    }
    return {
      color: theme.textSecondary,
      label: isArabic ? 'وضع يدوي' : 'Manual Mode',
      dots: 0,
    };
  }, [accuracy, t, isArabic, theme.textSecondary]);

  const handleApplyCoords = () => {
    const lat = Number(latInput);
    const lng = Number(lngInput);
    const ok = setCustomCoordinates({ latitude: lat, longitude: lng });
    if (!ok) {
      setCoordError(isArabic ? 'إحداثيات غير صالحة' : 'Invalid coordinates');
      return;
    }
    setCoordError(null);
    setShowCoordEditor(false);
  };

  return (
    <ThemedBackground testID="qibla-screen">
      <UnifiedHeader
        title={t('qibla') || 'القبلة'}
        subtitle={
          displayCityName ||
          (location
            ? `${formatDecimalCoordinate(location.latitude, 'lat', 2)}, ${formatDecimalCoordinate(
              location.longitude,
              'lng',
              2
            )}`
            : isArabic
              ? 'بوصلة القبلة'
              : 'Qibla Compass')
        }
        leftAction={
          <TouchableOpacity
            onPress={() => setShowInfoModal(true)}
            style={styles.headerBtn}
          >
            <Info size={18} color={isGolden ? '#FFD166' : '#FFFFFF'} />
          </TouchableOpacity>
        }
        rightAction={
          <TouchableOpacity
            onPress={() => setShowStylePicker(true)}
            style={styles.headerBtn}
          >
            <Palette size={18} color={isGolden ? '#FFD166' : '#FFFFFF'} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 12) + 100 },
        ]}
      >
        {/* Alignment / Guidance Banner */}
        <View
          style={[
            styles.guidanceBanner,
            {
              backgroundColor: isAligned ? theme.primaryLight : theme.card,
              borderColor: isAligned ? '#10B981' : theme.border,
            },
          ]}
        >
          {isAligned ? (
            <CheckCircle2 size={18} color="#10B981" />
          ) : (
            <CompassIcon size={18} color={accent} />
          )}
          <Text
            style={[
              styles.guidanceText,
              { color: isAligned ? '#10B981' : theme.text },
              androidTextFix,
            ]}
          >
            {turnGuidance}
          </Text>
        </View>

        {/* Compass Card */}
        <View
          style={[
            styles.compassCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Svg width={compassSize} height={compassSize} viewBox={`0 0 ${compassSize} ${compassSize}`}>
            <Defs>
              <SvgLinearGradient id="compassFace" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={faceStart} />
                <Stop offset="1" stopColor={faceEnd} />
              </SvgLinearGradient>
            </Defs>

            {/* Outer ring */}
            <Circle
              cx={half}
              cy={half}
              r={half - 4}
              fill="url(#compassFace)"
              stroke={isAligned ? '#10B981' : styleOpt.ringGradient[0]}
              strokeWidth={isAligned ? 4 : 3}
            />
            <Circle
              cx={half}
              cy={half}
              r={half - 24}
              fill="none"
              stroke={styleOpt.innerRingColor}
              strokeWidth={1.2}
              strokeDasharray={styleOpt.innerRingStyle === 'dashed' ? '5,5' : undefined}
            />

            {/* Rotating Compass Rose aligned against device heading */}
            <G rotation={-activeHeading} origin={`${half}, ${half}`}>
              {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
                const rad = ((deg - 90) * Math.PI) / 180;
                const rOuter = half - 10;
                const rInner = deg % 90 === 0 ? half - 22 : half - 17;
                return (
                  <Line
                    key={deg}
                    x1={half + rInner * Math.cos(rad)}
                    y1={half + rInner * Math.sin(rad)}
                    x2={half + rOuter * Math.cos(rad)}
                    y2={half + rOuter * Math.sin(rad)}
                    stroke={deg === 0 ? '#EF4444' : accent}
                    strokeWidth={deg % 90 === 0 ? 2.5 : 1.3}
                  />
                );
              })}
              {[
                { label: 'N', angle: 0, col: '#EF4444' },
                { label: 'E', angle: 90, col: theme.text },
                { label: 'S', angle: 180, col: theme.text },
                { label: 'W', angle: 270, col: theme.text },
              ].map((c) => {
                const rad = ((c.angle - 90) * Math.PI) / 180;
                const rText = half - 36;
                return (
                  <SvgText
                    key={c.label}
                    x={half + rText * Math.cos(rad)}
                    y={half + rText * Math.sin(rad) + 4}
                    fill={c.col}
                    fontSize={13}
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {c.label}
                  </SvgText>
                );
              })}

              {/* Kaaba Marker at exact bearing on the rose */}
              <G rotation={safeBearing} origin={`${half}, ${half}`}>
                <Circle
                  cx={half}
                  cy={18}
                  r={10}
                  fill={isAligned ? '#10B981' : arrowOpt.markerColor}
                />
                <SvgText
                  x={half}
                  y={22}
                  fontSize={11}
                  fontWeight="bold"
                  fill="#FFFFFF"
                  textAnchor="middle"
                >
                  🕋
                </SvgText>
              </G>
            </G>

            {/* Qibla Pointer Needle */}
            <G rotation={relativeAngle} origin={`${half}, ${half}`}>
              <Polygon
                points={`${half},${half - (half - 44)} ${half - 10},${half + 14} ${half},${half + 2} ${half + 10},${half + 14}`}
                fill={isAligned ? '#10B981' : arrowOpt.color}
              />
              <Polygon
                points={`${half},${half + (half - 58)} ${half - 6},${half + 10} ${half + 6},${half + 10}`}
                fill={arrowOpt.dimColor}
                opacity={0.7}
              />
            </G>

            {/* Center hub */}
            <Circle
              cx={half}
              cy={half}
              r={10}
              fill={theme.card}
              stroke={isAligned ? '#10B981' : accent}
              strokeWidth={3}
            />
          </Svg>

          {/* Bearing / Distance / Heading Readout */}
          <View style={styles.metricsRow}>
            <View style={styles.metricCell}>
              <Text style={[styles.metricVal, { color: accent }]}>
                {Math.round(safeBearing)}° {cardinalLabel}
              </Text>
              <Text style={[styles.metricCap, { color: theme.textSecondary }, androidTextFix]}>
                {t('qiblaDirection') || 'اتجاه القبلة'}
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[styles.metricVal, { color: theme.text }]}>
                {Math.round(safeDistance).toLocaleString()} {isArabic ? 'كم' : 'km'}
              </Text>
              <Text style={[styles.metricCap, { color: theme.textSecondary }, androidTextFix]}>
                {t('distanceToKaaba') || 'المسافة للكعبة'}
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[styles.metricVal, { color: theme.text }]}>
                {Math.round(normalizeAngle(activeHeading))}°
              </Text>
              <Text style={[styles.metricCap, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic ? 'زاوية الجهاز' : 'Heading'}
              </Text>
            </View>
          </View>

          {!hasOrientationSensor && (
            <View style={styles.manualHeadingRow}>
              <Text style={[styles.manualLabel, { color: theme.textSecondary }]}>
                {isArabic ? 'تدوير يدوي:' : 'Manual rotation:'}
              </Text>
              <TouchableOpacity
                onPress={() => setManualHeading(normalizeAngle(manualHeading - 15))}
                style={[styles.stepRotateBtn, { borderColor: theme.border }]}
              >
                <Text style={{ color: theme.text, fontWeight: '800' }}>-15°</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setManualHeading(normalizeAngle(manualHeading + 15))}
                style={[styles.stepRotateBtn, { borderColor: theme.border }]}
              >
                <Text style={{ color: theme.text, fontWeight: '800' }}>+15°</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Geodesic Vector Path Card */}
        {location && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: theme.text }, androidTextFix]}>
                {isArabic ? 'المسار الجيوديسي نحو مكة' : 'Geodesic Path to Makkah'}
              </Text>
              <Text style={[styles.coordSmall, { color: theme.textSecondary }]}>
                {formatDMSCoordinate(location.latitude, 'lat')}
              </Text>
            </View>
            <Svg width="100%" height={138} viewBox="0 0 300 148">
              <Path
                d={`M ${mapLayout.userX} ${mapLayout.userY} Q ${mapLayout.ctrlX} ${mapLayout.ctrlY} ${mapLayout.kaabaX} ${mapLayout.kaabaY}`}
                fill="none"
                stroke={accent}
                strokeWidth={2.2}
                strokeDasharray="5,4"
              />
              <Circle cx={mapLayout.userX} cy={mapLayout.userY} r={6} fill="#3777A8" />
              <Circle cx={mapLayout.kaabaX} cy={mapLayout.kaabaY} r={7} fill={accent} />
            </Svg>
          </View>
        )}

        {/* Location & City Presets */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.locHeader}>
            <MapPin size={16} color={accent} />
            <Text style={[styles.cardTitle, { color: theme.text, flex: 1 }, androidTextFix]}>
              {displayCityName || (isArabic ? 'موقعي الحالي (GPS)' : 'Current GPS Location')}
            </Text>
            <TouchableOpacity
              onPress={() => void refreshLocation()}
              disabled={isLoadingLocation}
              style={[styles.gpsPill, { backgroundColor: theme.buttonBg }]}
            >
              {isLoadingLocation ? (
                <ActivityIndicator size="small" color={theme.buttonText} />
              ) : (
                <Navigation size={13} color={theme.buttonText} />
              )}
              <Text style={[styles.gpsPillText, { color: theme.buttonText }]}>GPS</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                if (location) {
                  setLatInput(String(location.latitude));
                  setLngInput(String(location.longitude));
                }
                setShowCoordEditor((p) => !p);
              }}
              style={[
                styles.iconSquare,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              <SlidersHorizontal size={14} color={accent} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cityStrip}
          >
            {QIBLA_CITY_PRESETS.map((city) => {
              const selected = selectedPresetId === city.id;
              return (
                <TouchableOpacity
                  key={city.id}
                  onPress={() => selectCityPreset(city)}
                  style={[
                    styles.cityChip,
                    {
                      backgroundColor: selected ? theme.buttonBg : theme.cardElevated,
                      borderColor: selected ? accent : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: selected ? theme.buttonText : theme.text,
                    }}
                  >
                    {isArabic ? city.nameAr : city.nameEn}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {showCoordEditor && (
            <View style={styles.coordEditor}>
              <View style={styles.coordRow}>
                <TextInput
                  value={latInput}
                  onChangeText={setLatInput}
                  keyboardType="numeric"
                  placeholder="Lat"
                  placeholderTextColor={theme.textSecondary}
                  style={[styles.coordField, { borderColor: theme.border, color: theme.text }]}
                />
                <TextInput
                  value={lngInput}
                  onChangeText={setLngInput}
                  keyboardType="numeric"
                  placeholder="Lng"
                  placeholderTextColor={theme.textSecondary}
                  style={[styles.coordField, { borderColor: theme.border, color: theme.text }]}
                />
              </View>
              {coordError ? <Text style={styles.errText}>{coordError}</Text> : null}
              <TouchableOpacity
                onPress={handleApplyCoords}
                style={[styles.applyBtn, { backgroundColor: theme.buttonBg }]}
              >
                <Text style={{ color: theme.buttonText, fontSize: 12, fontWeight: '800' }}>
                  {isArabic ? 'تطبيق' : 'Apply'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Synced Prayer Times Preview */}
        {todayTimings && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: theme.text }, androidTextFix]}>
                {isArabic ? 'مواقيت الصلاة اليوم' : "Today's Prayer Times"}
              </Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/adhan')}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: accent }}>
                  {isArabic ? 'صفحة الأذان' : 'Open Adhan'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.prayersGrid}>
              {PRAYER_ORDER.map((pk) => {
                const active = nextPrayer?.key === pk && !nextPrayer.isTomorrow;
                return (
                  <View
                    key={pk}
                    style={[
                      styles.prayerTile,
                      {
                        backgroundColor: active ? theme.primaryLight : theme.cardElevated,
                        borderColor: active ? accent : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.prayerTileName, { color: theme.textSecondary }]}>
                      {isArabic ? PRAYER_META[pk].nameAr : PRAYER_META[pk].nameEn}
                    </Text>
                    <Text style={[styles.prayerTileTime, { color: active ? accent : theme.text }]}>
                      {formatPrayerTime(
                        todayTimings.timings[pk],
                        adhanSettings.timeFormat,
                        isArabic
                      )}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Sensor Accuracy */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.locHeader}>
            <Gauge size={16} color={accuracyConfig.color} />
            <Text style={[styles.cardTitle, { color: theme.text, flex: 1 }, androidTextFix]}>
              {t('sensorStatus') || 'حالة المستشعر'}: {accuracyConfig.label}
            </Text>
            <TouchableOpacity onPress={() => void refreshLocation()}>
              <RefreshCw size={16} color={accent} />
            </TouchableOpacity>
          </View>
        </View>

        <AdBanner />
      </ScrollView>

      <CompassStylePicker
        visible={showStylePicker}
        onClose={() => setShowStylePicker(false)}
      />

      {/* Calibration Info Modal */}
      <Modal
        visible={showInfoModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowInfoModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('qiblaInfoTitle') || 'طريقة معايرة البوصلة'}
              </Text>
              <TouchableOpacity onPress={() => setShowInfoModal(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.modalBody, { color: theme.textSecondary }, androidTextFix]}>
              {t('qiblaInfoText') ||
                'للحصول على أدق قراءة، حرّك هاتفك بشكل رقم 8 في الهواء وابتعد عن المعادن والمغناطيس.'}
            </Text>
          </View>
        </View>
      </Modal>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 12,
  },
  guidanceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  guidanceText: {
    fontSize: 13,
    fontWeight: '800',
  },
  compassCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 14,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  metricCell: {
    alignItems: 'center',
    gap: 2,
  },
  metricVal: {
    fontSize: 15,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  metricCap: {
    fontSize: 11,
  },
  manualHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  manualLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  stepRotateBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  coordSmall: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  locHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  gpsPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  iconSquare: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityStrip: {
    gap: 6,
  },
  cityChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  coordEditor: {
    gap: 8,
    paddingTop: 6,
  },
  coordRow: {
    flexDirection: 'row',
    gap: 8,
  },
  coordField: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
  },
  errText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: '700',
  },
  applyBtn: {
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  prayersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  prayerTile: {
    width: '31.8%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 8,
    alignItems: 'center',
    gap: 2,
  },
  prayerTileName: {
    fontSize: 11,
    fontWeight: '700',
  },
  prayerTileTime: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  modalBody: {
    fontSize: 13,
    lineHeight: 20,
  },
});

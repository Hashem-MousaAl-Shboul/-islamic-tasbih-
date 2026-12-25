import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import {
  Bell,
  BellOff,
  Check,
  Compass,
  Headphones,
  MapPin,
  Minus,
  Moon,
  Navigation,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react-native';
import {
  ADHAN_SUNNAH_STEPS,
  CALCULATION_METHODS,
  HIGH_LATITUDE_OPTIONS,
  OBLIGATORY_PRAYERS,
  POST_ADHAN_DUA,
  PRAYER_META,
  PRAYER_ORDER,
  PRE_ADHAN_OFFSETS,
  formatCountdownHMS,
  formatPrayerTime,
  getCalculationMethodMeta,
  parseHHMMToMinutes,
  type ObligatoryPrayerKey,
} from '@/constants/adhan';
import { QIBLA_CITY_PRESETS } from '@/hooks/useQibla';
import { useAdhanProgress, useAdhanStore } from '@/hooks/useAdhanStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import { MuezzinLibrarySection } from '@/components/MuezzinLibrarySection';
import AdBanner from '@/components/AdBanner';
import { formatAudioClock, getMuezzinById } from '@/utils/adhanAudioService';
import { computeSunnahMilestones, getNowInTimezone } from '@/utils/prayerTimesCalculator';
import { getCardinalDirectionLabel, getQiblaMetrics } from '@/utils/qiblaUtils';
import { androidTextFix } from '@/utils/androidOptimizations';

type ScheduleTab = 'today' | 'tomorrow' | 'week' | 'sunnah';
type DuaTab = 'dua' | 'sunnah';

const LiveCountdownText = memo(function LiveCountdownText({
  targetTime24,
  isTomorrow,
  timezone,
  fallbackFormatted,
  color,
}: {
  targetTime24: string;
  isTomorrow: boolean;
  timezone?: string;
  fallbackFormatted: string;
  color: string;
}) {
  const [isFocused, setIsFocused] = useState(true);
  const [tick, setTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  useEffect(() => {
    if (!isFocused) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [isFocused]);

  const text = useMemo(() => {
    void tick;
    const targetMins = parseHHMMToMinutes(targetTime24);
    if (targetMins === null) return fallbackFormatted;
    const clk = getNowInTimezone(Date.now(), timezone);
    const nowSec = clk.hours * 3600 + clk.minutes * 60 + clk.seconds;
    const targetSec = targetMins * 60 + (isTomorrow ? 86400 : 0);
    return formatCountdownHMS(Math.max(0, targetSec - nowSec));
  }, [tick, targetTime24, isTomorrow, timezone, fallbackFormatted]);

  return <Text style={[styles.countdownNum, { color }]}>{text}</Text>;
});

function PlaybackTime() {
  const { currentTime, duration } = useAdhanProgress();
  return duration > 0 ? ` · ${formatAudioClock(currentTime)} / ${formatAudioClock(duration)}` : null;
}

export default function AdhanScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();
  const isDark = theme.isDarkLike;

  const {
    settings,
    location,
    selectedPresetId,
    cityNameAr,
    cityNameEn,
    isLoadingLocation,
    todayTimings,
    tomorrowTimings,
    weekTimings,
    sunnahMilestones,
    isUsingOfflineCalc,
    nextPrayer,
    completedPrayersToday,
    completedPrayerCount,
    isAdhanPlaying,
    isAdhanPaused,
    isAdhanLoading,
    playingMuezzinId,
    updateSettings,
    updatePrayerOffset,
    resetPrayerOffsets,
    togglePrayerAlert,
    togglePrayerCompleted,
    selectCityPreset,
    setCustomCoordinates,
    requestLocation,
    refreshTimings,
    testAdhanAlert,
    playMuezzin,
    toggleMuezzinPlayback,
    stopAdhan,
    requestPrayerAlertPermission,
  } = useAdhanStore();

  // يُطلب الإذن عند فتح شاشة الأذان والتنبيهات مفعلة، لا عند إقلاع التطبيق
  useEffect(() => {
    if (settings.notificationsEnabled) void requestPrayerAlertPermission();
  }, [settings.notificationsEnabled, requestPrayerAlertPermission]);

  const [scheduleTab, setScheduleTab] = useState<ScheduleTab>('today');
  const [duaTab, setDuaTab] = useState<DuaTab>('dua');
  const [copiedSchedule, setCopiedSchedule] = useState(false);
  const [copiedDua, setCopiedDua] = useState(false);
  const [showMethodModal, setShowMethodModal] = useState(false);
  const [showCustomCoords, setShowCustomCoords] = useState(false);
  const [customLat, setCustomLat] = useState('');
  const [customLng, setCustomLng] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [coordError, setCoordError] = useState<string | null>(null);
  const [showOffsetEditor, setShowOffsetEditor] = useState(false);

  const accent = theme.secondary;
  const accentInk = '#141006';
  const displayCityName = isArabic ? cityNameAr : cityNameEn || cityNameAr;
  const hijriLabel = isArabic
    ? todayTimings?.hijriDateAr || todayTimings?.hijriDateEn
    : todayTimings?.hijriDateEn || todayTimings?.hijriDateAr;
  const nextPrayerMeta = nextPrayer ? PRAYER_META[nextPrayer.key] : null;
  const activeMuezzin = getMuezzinById(playingMuezzinId ?? settings.muezzinId);
  const methodMeta = getCalculationMethodMeta(settings.calculationMethod);
  const showPlaybackBanner = Boolean(
    playingMuezzinId && (isAdhanPlaying || isAdhanPaused || isAdhanLoading)
  );

  const qiblaMetrics = useMemo(() => getQiblaMetrics(location), [location]);
  const qiblaCardinal = useMemo(
    () => getCardinalDirectionLabel(qiblaMetrics.bearing, isArabic),
    [qiblaMetrics.bearing, isArabic]
  );

  const tomorrowMilestones = useMemo(() => {
    if (!tomorrowTimings) return null;
    return computeSunnahMilestones(tomorrowTimings.timings, tomorrowTimings.timings.fajr);
  }, [tomorrowTimings]);

  const hasAnyManualOffset = useMemo(
    () => PRAYER_ORDER.some((k) => (settings.prayerOffsets[k] || 0) !== 0),
    [settings.prayerOffsets]
  );

  const cityClock = getNowInTimezone(Date.now(), todayTimings?.timezone);
  const cityNowSeconds =
    cityClock.hours * 3600 + cityClock.minutes * 60 + cityClock.seconds;

  const displayedDayTimings = scheduleTab === 'tomorrow' ? tomorrowTimings : todayTimings;
  const displayedMilestones =
    scheduleTab === 'tomorrow' ? tomorrowMilestones : sunnahMilestones;

  const handleCopySchedule = async () => {
    if (!todayTimings) return;
    const cityTitle = displayCityName || (isArabic ? 'موقعي الحالي' : 'My Location');
    const lines = PRAYER_ORDER.map((k) => {
      const m = PRAYER_META[k];
      const name = isArabic ? m.nameAr : m.nameEn;
      const formatted = formatPrayerTime(
        todayTimings.timings[k],
        settings.timeFormat,
        isArabic
      );
      return `${name}: ${formatted}`;
    });
    const header = isArabic
      ? `مواقيت الصلاة — ${cityTitle}${hijriLabel ? ` (${hijriLabel})` : ''}`
      : `Prayer Times — ${cityTitle}${hijriLabel ? ` (${hijriLabel})` : ''}`;
    await Clipboard.setStringAsync(`${header}\n${lines.join('\n')}`);
    setCopiedSchedule(true);
    setTimeout(() => setCopiedSchedule(false), 1800);
  };

  const handleCopyDua = async () => {
    const text =
      duaTab === 'dua'
        ? `${POST_ADHAN_DUA.arabic}\n(${POST_ADHAN_DUA.referenceAr})`
        : ADHAN_SUNNAH_STEPS.map((s) =>
            isArabic ? `${s.titleAr}\n${s.textAr}` : `${s.titleEn}\n${s.textEn}`
          ).join('\n\n');
    await Clipboard.setStringAsync(text);
    setCopiedDua(true);
    setTimeout(() => setCopiedDua(false), 1800);
  };

  const handleApplyCoords = () => {
    const lat = Number(customLat);
    const lng = Number(customLng);
    const ok = setCustomCoordinates({ latitude: lat, longitude: lng }, customLabel);
    if (!ok) {
      setCoordError(
        isArabic
          ? 'أدخل خط عرض (-90..90) وخط طول (-180..180) صحيحين'
          : 'Enter valid lat (-90..90) and lng (-180..180)'
      );
      return;
    }
    setCoordError(null);
    setShowCustomCoords(false);
  };

  return (
    <ThemedBackground testID="adhan-screen">
      <UnifiedHeader
        title={isArabic ? 'الأذان ومواقيت الصلاة' : 'Adhan & Prayer Times'}
        subtitle={
          displayCityName
            ? `${displayCityName}${hijriLabel ? ` · ${hijriLabel}` : ''}`
            : hijriLabel || (isArabic ? 'تنبيهات الأذان الدقيقة' : 'Accurate Prayer Alerts')
        }
        leftAction={
          <TouchableOpacity
            onPress={() => (isAdhanPlaying ? stopAdhan() : void playMuezzin())}
            style={[
              styles.headerCircle,
              {
                backgroundColor: isAdhanPlaying ? theme.primaryLight : theme.cardElevated,
              },
            ]}
          >
            {isAdhanPlaying ? (
              <Square size={15} color={accentInk} fill={accentInk} />
            ) : (
              <Volume2 size={17} color={theme.primary} />
            )}
          </TouchableOpacity>
        }
        rightAction={
          <TouchableOpacity
            onPress={refreshTimings}
            style={[styles.headerCircle, { backgroundColor: theme.cardElevated }]}
          >
            <RefreshCw size={17} color={theme.primary} />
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
        {/* Active Adhan Playback Banner */}
        {showPlaybackBanner && (
          <View
            style={[
              styles.playbackBanner,
              { backgroundColor: theme.primaryLight, borderColor: accent },
            ]}
          >
            <View style={[styles.playbackIcon, { backgroundColor: accent }]}>
              <Headphones size={18} color={accentInk} />
            </View>
            <View style={styles.playbackInfo}>
              <Text style={[styles.playbackStatus, { color: accent }]}>
                {isAdhanLoading
                  ? isArabic
                    ? 'جاري التحميل...'
                    : 'Loading...'
                  : isAdhanPlaying
                    ? isArabic
                      ? 'يرفع الآن صوت الأذان'
                      : 'Adhan Playing Now'
                    : isArabic
                      ? 'متوقف مؤقتاً'
                      : 'Paused'}
              </Text>
              <Text style={[styles.playbackName, { color: theme.text }]} numberOfLines={1}>
                {isArabic ? activeMuezzin.nameAr : activeMuezzin.nameEn}
                <PlaybackTime />
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => void toggleMuezzinPlayback(activeMuezzin.id)}
              style={[styles.bannerBtn, { backgroundColor: theme.cardElevated }]}
            >
              {isAdhanLoading ? (
                <ActivityIndicator size="small" color={accent} />
              ) : isAdhanPlaying ? (
                <Pause size={14} color={theme.text} />
              ) : (
                <Play size={14} color={theme.text} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={stopAdhan}
              style={[styles.bannerBtn, { backgroundColor: accent }]}
            >
              <Square size={13} color={accentInk} fill={accentInk} />
            </TouchableOpacity>
          </View>
        )}

        {/* Hero Next Prayer Countdown Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.heroTop}>
            <View style={styles.heroLeft}>
              <Text style={[styles.heroCap, { color: accent }, androidTextFix]}>
                {nextPrayer
                  ? isArabic
                    ? nextPrayer.isTomorrow
                      ? 'الصلاة القادمة (غداً)'
                      : 'الصلاة القادمة'
                    : nextPrayer.isTomorrow
                      ? 'Next Prayer (Tomorrow)'
                      : 'Next Prayer'
                  : isArabic
                    ? 'مواقيت الصلاة اليومية'
                    : 'Daily Prayer Schedule'}
              </Text>
              <View style={styles.heroNameRow}>
                <Text style={[styles.heroPrayerName, { color: theme.text }, androidTextFix]}>
                  {nextPrayerMeta
                    ? isArabic
                      ? nextPrayerMeta.nameAr
                      : nextPrayerMeta.nameEn
                    : '--'}
                </Text>
                {nextPrayer && (
                  <Text style={[styles.heroTime, { color: theme.textSecondary }]}>
                    {formatPrayerTime(nextPrayer.time24, settings.timeFormat, isArabic)}
                  </Text>
                )}
              </View>
              <Text style={[styles.heroMeta, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic
                  ? `أنجزت ${completedPrayerCount} من ٥ صلوات اليوم`
                  : `${completedPrayerCount}/5 prayers logged`}
                {isUsingOfflineCalc
                  ? isArabic
                    ? ' · حساب فلكي محلي'
                    : ' · Local calc'
                  : ''}
              </Text>
            </View>

            {nextPrayer && (
              <View style={styles.countdownBox}>
                <Text style={[styles.countdownCap, { color: theme.textSecondary }]}>
                  {isArabic ? 'المتبقي' : 'Remaining'}
                </Text>
                <LiveCountdownText
                  targetTime24={nextPrayer.time24}
                  isTomorrow={nextPrayer.isTomorrow}
                  timezone={todayTimings?.timezone}
                  fallbackFormatted={nextPrayer.formattedCountdown}
                  color={accent}
                />
              </View>
            )}
          </View>

          {nextPrayer && (
            <View style={[styles.progressTrack, { backgroundColor: theme.progressTrack }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${nextPrayer.progressPercent.toFixed(1)}%`,
                    backgroundColor: accent,
                  },
                ]}
              />
            </View>
          )}

          <View style={styles.heroActions}>
            <TouchableOpacity
              onPress={() => void handleCopySchedule()}
              style={[
                styles.heroOutlineBtn,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              {copiedSchedule ? (
                <Check size={14} color={accent} />
              ) : (
                <Share2 size={14} color={accent} />
              )}
              <Text style={[styles.heroBtnText, { color: theme.text }]}>
                {isArabic ? 'نسخ الجدول' : 'Copy Schedule'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => (isAdhanPlaying ? stopAdhan() : void playMuezzin())}
              style={[styles.heroPrimaryBtn, { backgroundColor: accent }]}
            >
              {isAdhanPlaying ? (
                <Square size={12} color={accentInk} fill={accentInk} />
              ) : (
                <Volume2 size={14} color={accentInk} />
              )}
              <Text style={[styles.heroBtnText, { color: accentInk }]}>
                {isAdhanPlaying
                  ? isArabic
                    ? 'إيقاف الأذان'
                    : 'Stop'
                  : isArabic
                    ? 'سماع المؤذن'
                    : 'Play Adhan'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Location & Quick City Selector + Qibla link */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.locTop}>
            <MapPin size={16} color={accent} />
            <Text style={[styles.locTitle, { color: theme.text }, androidTextFix]}>
              {displayCityName || (isArabic ? 'موقعك الحالي (GPS)' : 'Current Location')}
            </Text>
            <TouchableOpacity
              onPress={requestLocation}
              disabled={isLoadingLocation}
              style={[styles.gpsBtn, { backgroundColor: theme.buttonBg }]}
            >
              {isLoadingLocation ? (
                <ActivityIndicator size="small" color={theme.buttonText} />
              ) : (
                <Navigation size={13} color={theme.buttonText} />
              )}
              <Text style={[styles.gpsBtnText, { color: theme.buttonText }]}>GPS</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setCustomLat(String(location.latitude));
                setCustomLng(String(location.longitude));
                setCustomLabel(displayCityName || '');
                setShowCustomCoords((p) => !p);
              }}
              style={[
                styles.coordToggleBtn,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              <SlidersHorizontal size={14} color={accent} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cityRow}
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
                      backgroundColor: selected ? accent : theme.cardElevated,
                      borderColor: selected ? accent : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.cityChipText,
                      { color: selected ? accentInk : theme.text },
                      androidTextFix,
                    ]}
                  >
                    {isArabic ? city.nameAr : city.nameEn}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {showCustomCoords && (
            <View style={[styles.coordBox, { borderTopColor: theme.border }]}>
              <View style={styles.coordInputsRow}>
                <TextInput
                  value={customLat}
                  onChangeText={setCustomLat}
                  keyboardType="numeric"
                  placeholder="Lat (e.g. 21.42)"
                  placeholderTextColor={theme.textSecondary}
                  style={[styles.coordInput, { borderColor: theme.border, color: theme.text }]}
                />
                <TextInput
                  value={customLng}
                  onChangeText={setCustomLng}
                  keyboardType="numeric"
                  placeholder="Lng (e.g. 39.82)"
                  placeholderTextColor={theme.textSecondary}
                  style={[styles.coordInput, { borderColor: theme.border, color: theme.text }]}
                />
              </View>
              <TextInput
                value={customLabel}
                onChangeText={setCustomLabel}
                placeholder={isArabic ? 'اسم المدينة (اختياري)' : 'City label (optional)'}
                placeholderTextColor={theme.textSecondary}
                style={[styles.coordInput, { borderColor: theme.border, color: theme.text }]}
              />
              {coordError ? <Text style={styles.errText}>{coordError}</Text> : null}
              <TouchableOpacity
                onPress={handleApplyCoords}
                style={[styles.applyCoordBtn, { backgroundColor: theme.buttonBg }]}
              >
                <Text style={[styles.applyCoordText, { color: theme.buttonText }]}>
                  {isArabic ? 'تطبيق الإحداثيات' : 'Apply Coordinates'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Mini Qibla Strip */}
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/qibla')}
            style={[
              styles.qiblaMiniStrip,
              { backgroundColor: theme.cardElevated, borderColor: theme.border },
            ]}
          >
            <Compass size={16} color={accent} />
            <Text style={[styles.qiblaMiniText, { color: theme.text }, androidTextFix]}>
              {isArabic
                ? `اتجاه القبلة: ${Math.round(qiblaMetrics.bearing)}° ${qiblaCardinal} · ${Math.round(
                    qiblaMetrics.distanceKm
                  )} كم`
                : `Qibla: ${Math.round(qiblaMetrics.bearing)}° ${qiblaCardinal} · ${Math.round(
                    qiblaMetrics.distanceKm
                  )} km`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Prayer Schedule Tabs */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View
            style={[
              styles.schedTabsRow,
              { backgroundColor: theme.cardElevated, borderColor: theme.border },
            ]}
          >
            {(
              [
                { id: 'today', label: isArabic ? 'اليوم' : 'Today' },
                { id: 'tomorrow', label: isArabic ? 'غداً' : 'Tomorrow' },
                { id: 'week', label: isArabic ? '٧ أيام' : '7 Days' },
                { id: 'sunnah', label: isArabic ? 'السنن والليل' : 'Night/Sunnah' },
              ] as const
            ).map((tItem) => {
              const active = scheduleTab === tItem.id;
              return (
                <TouchableOpacity
                  key={tItem.id}
                  onPress={() => setScheduleTab(tItem.id)}
                  style={[styles.schedTab, active && { backgroundColor: theme.buttonBg }]}
                >
                  <Text
                    style={[
                      styles.schedTabText,
                      { color: active ? theme.buttonText : theme.textSecondary },
                      androidTextFix,
                    ]}
                  >
                    {tItem.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {(scheduleTab === 'today' || scheduleTab === 'tomorrow') && displayedDayTimings && (
            <View style={styles.prayersList}>
              {PRAYER_ORDER.map((key) => {
                const meta = PRAYER_META[key];
                const rawTime = displayedDayTimings.timings[key];
                const isNext =
                  scheduleTab === 'today' && nextPrayer?.key === key && !nextPrayer.isTomorrow;
                const mins = parseHHMMToMinutes(rawTime);
                const passed =
                  scheduleTab === 'today' && mins !== null && mins * 60 < cityNowSeconds;
                const alertOn = settings.enabledPrayers[key];
                const isObligatory = OBLIGATORY_PRAYERS.includes(key as ObligatoryPrayerKey);
                const done =
                  scheduleTab === 'today' &&
                  isObligatory &&
                  completedPrayersToday[key as ObligatoryPrayerKey];

                return (
                  <View
                    key={key}
                    style={[
                      styles.prayerRow,
                      {
                        backgroundColor: isNext ? theme.primaryLight : theme.cardElevated,
                        borderColor: isNext ? accent : theme.border,
                        opacity: passed && !isNext ? 0.72 : 1,
                      },
                    ]}
                  >
                    {scheduleTab === 'today' && isObligatory ? (
                      <TouchableOpacity
                        onPress={() => togglePrayerCompleted(key as ObligatoryPrayerKey)}
                        style={[
                          styles.checkCircle,
                          {
                            borderColor: done ? '#C97A1E' : theme.border,
                            backgroundColor: done ? '#C97A1E' : 'transparent',
                          },
                        ]}
                      >
                        {done ? <Check size={12} color="#FFFFFF" /> : null}
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.dotPlaceholder} />
                    )}

                    <View style={styles.prayerNameWrap}>
                      <Text style={[styles.prayerName, { color: theme.text }, androidTextFix]}>
                        {isArabic ? meta.nameAr : meta.nameEn}
                      </Text>
                      {isNext && (
                        <Text style={[styles.nextTag, { color: accent }]}>
                          {isArabic ? 'القادمة' : 'Next'}
                        </Text>
                      )}
                    </View>

                    <Text style={[styles.prayerTimeText, { color: isNext ? accent : theme.text }]}>
                      {formatPrayerTime(rawTime, settings.timeFormat, isArabic)}
                    </Text>

                    <TouchableOpacity
                      onPress={() => togglePrayerAlert(key)}
                      style={[
                        styles.bellBtn,
                        {
                          backgroundColor: alertOn
                            ? isDark
                              ? 'rgba(217,135,77,0.18)'
                              : 'rgba(169,72,28,0.1)'
                            : 'transparent',
                        },
                      ]}
                    >
                      {alertOn ? (
                        <Bell size={15} color={accent} />
                      ) : (
                        <BellOff size={15} color={theme.textSecondary} />
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}

              {/* Fine-tune Offsets toggle */}
              <TouchableOpacity
                onPress={() => setShowOffsetEditor((p) => !p)}
                style={styles.offsetToggleLink}
              >
                <SlidersHorizontal size={13} color={accent} />
                <Text style={[styles.offsetToggleText, { color: accent }]}>
                  {isArabic ? 'ضبط التمكين بالدقائق (±١٥ د)' : 'Fine-Tune Offsets (±15m)'}
                </Text>
              </TouchableOpacity>

              {showOffsetEditor && (
                <View style={[styles.offsetsBox, { borderColor: theme.border }]}>
                  <View style={styles.offsetsHead}>
                    <Text style={[styles.offsetsHeadText, { color: theme.textSecondary }]}>
                      {isArabic ? 'إزاحة يدوية لكل صلاة' : 'Manual offset per prayer'}
                    </Text>
                    {hasAnyManualOffset && (
                      <TouchableOpacity onPress={resetPrayerOffsets}>
                        <RotateCcw size={14} color={accent} />
                      </TouchableOpacity>
                    )}
                  </View>
                  {PRAYER_ORDER.map((k) => {
                    const offset = settings.prayerOffsets[k] || 0;
                    return (
                      <View key={k} style={styles.offsetRow}>
                        <Text style={[styles.offsetName, { color: theme.text }]}>
                          {isArabic ? PRAYER_META[k].nameAr : PRAYER_META[k].nameEn}
                        </Text>
                        <View style={styles.offsetCtrls}>
                          <TouchableOpacity
                            onPress={() => updatePrayerOffset(k, -1)}
                            style={[styles.offsetBtn, { borderColor: theme.border }]}
                          >
                            <Minus size={13} color={theme.text} />
                          </TouchableOpacity>
                          <Text style={[styles.offsetVal, { color: accent }]}>
                            {offset > 0 ? `+${offset}` : offset}m
                          </Text>
                          <TouchableOpacity
                            onPress={() => updatePrayerOffset(k, 1)}
                            style={[styles.offsetBtn, { borderColor: theme.border }]}
                          >
                            <Plus size={13} color={theme.text} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {scheduleTab === 'week' && (
            <View style={styles.weekList}>
              {weekTimings.map((day) => (
                <View
                  key={day.dateKey}
                  style={[
                    styles.weekCard,
                    { backgroundColor: theme.cardElevated, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.weekDayTitle, { color: accent }, androidTextFix]}>
                    {isArabic
                      ? `${day.dayNameAr || ''} ${day.gregorianShortAr || day.dateKey}`
                      : `${day.dayNameEn || ''} ${day.gregorianShortEn || day.dateKey}`}
                  </Text>
                  <View style={styles.weekTimesGrid}>
                    {OBLIGATORY_PRAYERS.map((pk) => (
                      <View key={pk} style={styles.weekCell}>
                        <Text style={[styles.weekCellName, { color: theme.textSecondary }]}>
                          {isArabic ? PRAYER_META[pk].nameAr : PRAYER_META[pk].nameEn}
                        </Text>
                        <Text style={[styles.weekCellTime, { color: theme.text }]}>
                          {formatPrayerTime(day.timings[pk], settings.timeFormat, isArabic)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          )}

          {scheduleTab === 'sunnah' && displayedMilestones && (
            <View style={styles.sunnahList}>
              {[
                {
                  label: isArabic ? 'الإمساك' : 'Imsak',
                  time: displayedMilestones.imsak,
                },
                {
                  label: isArabic ? 'بداية الضحى' : 'Duha Start',
                  time: displayedMilestones.duhaStart,
                },
                {
                  label: isArabic ? 'منتصف الليل الشرعي' : 'Islamic Midnight',
                  time: displayedMilestones.midnight,
                },
                {
                  label: isArabic ? 'الثلث الأخير من الليل' : 'Last Third of Night',
                  time: displayedMilestones.lastThird,
                },
              ].map((m, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.sunnahRow,
                    { backgroundColor: theme.cardElevated, borderColor: theme.border },
                  ]}
                >
                  <View style={styles.sunnahLeft}>
                    <Moon size={15} color={accent} />
                    <Text style={[styles.sunnahName, { color: theme.text }, androidTextFix]}>
                      {m.label}
                    </Text>
                  </View>
                  <Text style={[styles.sunnahTime, { color: accent }]}>
                    {formatPrayerTime(m.time, settings.timeFormat, isArabic)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Adhan Settings Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.cardHeading, { color: theme.text }, androidTextFix]}>
            {isArabic ? 'إعدادات الحساب والتنبيه' : 'Calculation & Alerts'}
          </Text>

          <TouchableOpacity
            onPress={() => setShowMethodModal(true)}
            style={[
              styles.settingTile,
              { backgroundColor: theme.cardElevated, borderColor: theme.border },
            ]}
          >
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: theme.text }, androidTextFix]}>
                {isArabic ? 'طريقة الحساب' : 'Calculation Method'}
              </Text>
              <Text style={[styles.settingSub, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic ? methodMeta.nameAr : methodMeta.nameEn}
              </Text>
            </View>
            <Sparkles size={16} color={accent} />
          </TouchableOpacity>

          {/* Asr & Time Format toggles */}
          <View style={styles.twoPillsRow}>
            <TouchableOpacity
              onPress={() =>
                updateSettings({ asrSchool: settings.asrSchool === 0 ? 1 : 0 })
              }
              style={[
                styles.halfPillBtn,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.halfPillCap, { color: theme.textSecondary }]}>
                {isArabic ? 'مذهب العصر' : 'Asr School'}
              </Text>
              <Text style={[styles.halfPillVal, { color: accent }]}>
                {settings.asrSchool === 0
                  ? isArabic
                    ? 'الجمهور (شافعي)'
                    : 'Standard'
                  : isArabic
                    ? 'حنفي'
                    : 'Hanafi'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                updateSettings({
                  timeFormat: settings.timeFormat === '12h' ? '24h' : '12h',
                })
              }
              style={[
                styles.halfPillBtn,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.halfPillCap, { color: theme.textSecondary }]}>
                {isArabic ? 'تنسيق الوقت' : 'Time Format'}
              </Text>
              <Text style={[styles.halfPillVal, { color: accent }]}>
                {settings.timeFormat === '12h'
                  ? isArabic
                    ? '١٢ ساعة'
                    : '12-Hour'
                  : isArabic
                    ? '٢٤ ساعة'
                    : '24-Hour'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Pre-Adhan Offset */}
          <Text style={[styles.subCap, { color: theme.textSecondary }]}>
            {isArabic ? 'تذكير قبل الأذان' : 'Pre-Adhan Reminder'}
          </Text>
          <View style={styles.preOffsetRow}>
            {PRE_ADHAN_OFFSETS.map((min) => {
              const active = settings.preAdhanOffsetMin === min;
              return (
                <TouchableOpacity
                  key={min}
                  onPress={() => updateSettings({ preAdhanOffsetMin: min })}
                  style={[
                    styles.preChip,
                    {
                      backgroundColor: active ? accent : theme.cardElevated,
                      borderColor: active ? accent : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: active ? accentInk : theme.text,
                    }}
                  >
                    {min === 0 ? (isArabic ? 'عند الأذان' : 'On Time') : `${min}m`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Toggles */}
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: theme.text }, androidTextFix]}>
              {isArabic ? 'تفعيل إشعارات الأذان' : 'Enable Prayer Alerts'}
            </Text>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={(v) => updateSettings({ notificationsEnabled: v })}
              trackColor={{ false: theme.border, true: accent }}
              thumbColor="#FFFFFF"
              {...({ activeThumbColor: '#FFFFFF' } as object)}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: theme.text }, androidTextFix]}>
              {isArabic ? 'تشغيل الأذان تلقائياً عند دخول الوقت' : 'Auto-play Adhan at Prayer Time'}
            </Text>
            <Switch
              value={settings.autoPlayAdhan}
              onValueChange={(v) => updateSettings({ autoPlayAdhan: v })}
              trackColor={{ false: theme.border, true: accent }}
              thumbColor="#FFFFFF"
              {...({ activeThumbColor: '#FFFFFF' } as object)}
            />
          </View>

          <TouchableOpacity
            onPress={() => void testAdhanAlert()}
            style={[styles.testAlertBtn, { backgroundColor: theme.buttonBg }]}
          >
            <Bell size={15} color={theme.buttonText} />
            <Text style={[styles.testAlertText, { color: theme.buttonText }]}>
              {isArabic ? 'تجربة تنبيه وصوت الأذان' : 'Test Adhan Alert & Sound'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Muezzin Library */}
        <MuezzinLibrarySection />

        {/* Post-Adhan Dua & Sunnah Steps */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.duaTop}>
            <View style={styles.duaTabs}>
              {(
                [
                  { id: 'dua', label: isArabic ? 'دعاء بعد الأذان' : 'Post-Adhan Dua' },
                  { id: 'sunnah', label: isArabic ? 'سنن الأذان' : 'Adhan Sunnah' },
                ] as const
              ).map((dt) => {
                const active = duaTab === dt.id;
                return (
                  <TouchableOpacity
                    key={dt.id}
                    onPress={() => setDuaTab(dt.id)}
                    style={[
                      styles.duaTabBtn,
                      {
                        backgroundColor: active ? accent : theme.cardElevated,
                        borderColor: active ? accent : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: active ? accentInk : theme.text,
                      }}
                    >
                      {dt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              onPress={() => void handleCopyDua()}
              style={[
                styles.copyDuaBtn,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              {copiedDua ? (
                <Check size={14} color="#C97A1E" />
              ) : (
                <Share2 size={14} color={accent} />
              )}
            </TouchableOpacity>
          </View>

          {duaTab === 'dua' ? (
            <View style={styles.duaContent}>
              <Text style={[styles.duaArabic, { color: theme.text }, androidTextFix]}>
                {POST_ADHAN_DUA.arabic}
              </Text>
              <Text style={[styles.duaRef, { color: accent }]}>
                {isArabic ? POST_ADHAN_DUA.referenceAr : POST_ADHAN_DUA.referenceEn}
              </Text>
            </View>
          ) : (
            <View style={styles.stepsList}>
              {ADHAN_SUNNAH_STEPS.map((step) => (
                <View
                  key={step.id}
                  style={[
                    styles.stepCard,
                    { backgroundColor: theme.cardElevated, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.stepTitle, { color: accent }, androidTextFix]}>
                    {isArabic ? step.titleAr : step.titleEn}
                  </Text>
                  <Text style={[styles.stepBody, { color: theme.text }, androidTextFix]}>
                    {isArabic ? step.textAr : step.textEn}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <AdBanner />
      </ScrollView>

      {/* Calculation Method Picker Modal */}
      <Modal
        visible={showMethodModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMethodModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {isArabic ? 'طريقة الحساب الفقهية' : 'Calculation Method'}
              </Text>
              <TouchableOpacity onPress={() => setShowMethodModal(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalList}>
              {CALCULATION_METHODS.map((m) => {
                const selected = settings.calculationMethod === m.id;
                return (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() => {
                      updateSettings({ calculationMethod: m.id });
                      setShowMethodModal(false);
                    }}
                    style={[
                      styles.methodOption,
                      {
                        backgroundColor: selected ? theme.primaryLight : theme.cardElevated,
                        borderColor: selected ? accent : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.methodName, { color: theme.text }, androidTextFix]}>
                      {isArabic ? m.nameAr : m.nameEn}
                    </Text>
                    <Text style={[styles.methodSpecs, { color: theme.textSecondary }]}>
                      {isArabic ? m.specsAr : m.specsEn}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <Text style={[styles.subCap, { color: theme.textSecondary, marginTop: 8 }]}>
                {isArabic ? 'قاعدة خطوط العرض العليا' : 'High Latitude Rule'}
              </Text>
              <View style={styles.highLatRow}>
                {HIGH_LATITUDE_OPTIONS.map((hl) => {
                  const selected = settings.highLatitudeRule === hl.id;
                  return (
                    <TouchableOpacity
                      key={hl.id}
                      onPress={() => {
                        updateSettings({ highLatitudeRule: hl.id });
                        setShowMethodModal(false);
                      }}
                      style={[
                        styles.highLatChip,
                        {
                          backgroundColor: selected ? accent : theme.cardElevated,
                          borderColor: selected ? accent : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: selected ? accentInk : theme.text,
                        }}
                      >
                        {isArabic ? hl.labelAr : hl.labelEn}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  headerCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 12,
  },
  playbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  playbackIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playbackInfo: {
    flex: 1,
  },
  playbackStatus: {
    fontSize: 11,
    fontWeight: '700',
  },
  playbackName: {
    fontSize: 13,
    fontWeight: '800',
  },
  bannerBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroLeft: {
    flex: 1,
    gap: 3,
  },
  heroCap: {
    fontSize: 12,
    fontWeight: '800',
  },
  heroNameRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    flexWrap: 'wrap',
  },
  heroPrayerName: {
    fontSize: 26,
    fontWeight: '900',
  },
  heroTime: {
    fontSize: 16,
    fontWeight: '700',
  },
  heroMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  countdownBox: {
    alignItems: 'flex-end',
  },
  countdownCap: {
    fontSize: 10,
    fontWeight: '700',
  },
  countdownNum: {
    fontSize: 24,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  heroActions: {
    flexDirection: 'row',
    gap: 8,
  },
  heroOutlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  heroPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  heroBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  locTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  gpsBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  coordToggleBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityRow: {
    gap: 6,
  },
  cityChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  cityChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  coordBox: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  coordInputsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  coordInput: {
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
  applyCoordBtn: {
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  applyCoordText: {
    fontSize: 12,
    fontWeight: '800',
  },
  qiblaMiniStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  qiblaMiniText: {
    fontSize: 12,
    fontWeight: '700',
  },
  schedTabsRow: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  schedTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
  },
  schedTabText: {
    fontSize: 11,
    fontWeight: '800',
  },
  prayersList: {
    gap: 8,
  },
  prayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotPlaceholder: {
    width: 22,
  },
  prayerNameWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  prayerName: {
    fontSize: 14,
    fontWeight: '800',
  },
  nextTag: {
    fontSize: 10,
    fontWeight: '800',
  },
  prayerTimeText: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  bellBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offsetToggleLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  offsetToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  offsetsBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  offsetsHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  offsetsHeadText: {
    fontSize: 11,
    fontWeight: '700',
  },
  offsetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offsetName: {
    fontSize: 13,
    fontWeight: '700',
  },
  offsetCtrls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offsetBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offsetVal: {
    fontSize: 12,
    fontWeight: '800',
    minWidth: 34,
    textAlign: 'center',
  },
  weekList: {
    gap: 8,
  },
  weekCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  weekDayTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  weekTimesGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekCell: {
    alignItems: 'center',
    gap: 2,
  },
  weekCellName: {
    fontSize: 10,
  },
  weekCellTime: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  sunnahList: {
    gap: 8,
  },
  sunnahRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  sunnahLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sunnahName: {
    fontSize: 13,
    fontWeight: '700',
  },
  sunnahTime: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: '800',
  },
  settingTile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  settingInfo: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  settingSub: {
    fontSize: 11,
    marginTop: 2,
  },
  twoPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  halfPillBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 2,
  },
  halfPillCap: {
    fontSize: 10,
    fontWeight: '700',
  },
  halfPillVal: {
    fontSize: 13,
    fontWeight: '800',
  },
  subCap: {
    fontSize: 11,
    fontWeight: '700',
  },
  preOffsetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  preChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  testAlertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 14,
  },
  testAlertText: {
    fontSize: 13,
    fontWeight: '800',
  },
  duaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  duaTabs: {
    flexDirection: 'row',
    gap: 6,
    flex: 1,
  },
  duaTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  copyDuaBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duaContent: {
    gap: 6,
  },
  duaArabic: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 28,
    textAlign: 'right',
  },
  duaRef: {
    fontSize: 11,
    fontWeight: '700',
  },
  stepsList: {
    gap: 8,
  },
  stepCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    gap: 3,
  },
  stepTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepBody: {
    fontSize: 12,
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    padding: 18,
    maxHeight: '80%',
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  modalList: {
    gap: 8,
  },
  methodOption: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
    gap: 3,
  },
  methodName: {
    fontSize: 14,
    fontWeight: '800',
  },
  methodSpecs: {
    fontSize: 11,
  },
  highLatRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
    marginBottom: 16,
  },
  highLatChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
});

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert, AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import {
  DEFAULT_PRAYER_OFFSETS,
  HIGH_LATITUDE_OPTIONS,
  OBLIGATORY_PRAYERS,
  PRAYER_META,
  PRAYER_ORDER,
  applyOffsetToHHMM,
  formatCountdownHMS,
  parseHHMMToMinutes,
  type AsrSchoolId,
  type CalculationMethodId,
  type HighLatitudeRule,
  type ObligatoryPrayerKey,
  type PrayerKey,
} from '@/constants/adhan';
import {
  QIBLA_CITY_PRESETS,
  getMemorySharedLocation,
  readSharedLocationAsync,
  subscribeSharedLocation,
  writeSharedLocation,
  type CityPreset,
} from '@/utils/locationSync';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTasbihSettings } from '@/hooks/useTasbihStore';
import {
  isAdhanScheduleActive,
  requestNotificationPermission,
  sendAdhanNotification,
  syncAdhanSchedule,
  type ScheduledAdhanAlert,
} from '@/hooks/useNotifications';
import {
  adhanAudioService,
  type AdhanAudioSnapshot,
  type MuezzinId,
} from '@/utils/adhanAudioService';
import { hapticService } from '@/utils/hapticService';
import {
  computeLocalPrayerTimings,
  computeSunnahMilestones,
  getNowInTimezone,
  resolveTimezoneOffsetHours,
  type ComputedDayTimings,
  type SunnahMilestones,
} from '@/utils/prayerTimesCalculator';
import { isValidCoordinates, type Coordinates } from '@/utils/qiblaUtils';

const ADHAN_SETTINGS_KEY = 'adhan_settings_v1';
const TIMINGS_CACHE_KEY = 'adhan_timings_cache_v1';
const FIRED_ALERTS_KEY = 'adhan_fired_alerts_v1';
const COMPLETED_PRAYERS_KEY = 'adhan_completed_prayers_v1';

export interface AdhanSettings {
  calculationMethod: CalculationMethodId;
  asrSchool: AsrSchoolId;
  highLatitudeRule: HighLatitudeRule;
  timeFormat: '12h' | '24h';
  muezzinId: MuezzinId;
  fajrMuezzinId: MuezzinId;
  useSeparateFajrAdhan: boolean;
  favoriteMuezzins: MuezzinId[];
  volume: number;
  autoPlayAdhan: boolean;
  notificationsEnabled: boolean;
  preAdhanOffsetMin: 0 | 5 | 10 | 15;
  enabledPrayers: Record<PrayerKey, boolean>;
  prayerOffsets: Record<PrayerKey, number>;
}

const DEFAULT_ADHAN_SETTINGS: AdhanSettings = {
  calculationMethod: 4,
  asrSchool: 0,
  highLatitudeRule: 'angle-based',
  timeFormat: '12h',
  muezzinId: 'makkah',
  fajrMuezzinId: 'fajr_makkah',
  useSeparateFajrAdhan: false,
  favoriteMuezzins: ['makkah', 'madinah', 'alafasy'],
  volume: 0.85,
  autoPlayAdhan: true,
  notificationsEnabled: true,
  preAdhanOffsetMin: 0,
  enabledPrayers: {
    fajr: true,
    sunrise: false,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
  prayerOffsets: { ...DEFAULT_PRAYER_OFFSETS },
};

export type AdhanDayTimings = ComputedDayTimings;

export interface NextPrayerInfo {
  key: PrayerKey;
  time24: string;
  isTomorrow: boolean;
  remainingSeconds: number;
  formattedCountdown: string;
  progressPercent: number;
}

const EMPTY_COMPLETED_PRAYERS: Record<ObligatoryPrayerKey, boolean> = {
  fajr: false,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
};

interface AdhanContextValue {
  settings: AdhanSettings;
  location: Coordinates;
  selectedPresetId: string | null;
  cityNameAr: string | null;
  cityNameEn: string | null;
  isLoadingLocation: boolean;
  todayTimings: AdhanDayTimings | null;
  tomorrowTimings: AdhanDayTimings | null;
  tomorrowFajr: string | null;
  weekTimings: AdhanDayTimings[];
  sunnahMilestones: SunnahMilestones | null;
  loadingTimings: boolean;
  timingsError: boolean;
  isUsingOfflineCalc: boolean;
  nextPrayer: NextPrayerInfo | null;
  completedPrayersToday: Record<ObligatoryPrayerKey, boolean>;
  completedPrayerCount: number;
  isAdhanPlaying: boolean;
  isAdhanPaused: boolean;
  isAdhanLoading: boolean;
  playingMuezzinId: MuezzinId | null;
  usedFallbackChime: boolean;
  updateSettings: (partial: Partial<AdhanSettings>) => void;
  updatePrayerOffset: (key: PrayerKey, deltaOrValue: number, mode?: 'delta' | 'set') => void;
  resetPrayerOffsets: () => void;
  togglePrayerAlert: (key: PrayerKey) => void;
  togglePrayerCompleted: (key: ObligatoryPrayerKey) => void;
  toggleFavoriteMuezzin: (id: MuezzinId) => void;
  selectCityPreset: (preset: CityPreset) => void;
  setCustomCoordinates: (coords: Coordinates, label?: string) => boolean;
  requestLocation: () => void;
  refreshTimings: () => void;
  requestPrayerAlertPermission: () => Promise<void>;
  testAdhanAlert: () => Promise<void>;
  playMuezzin: (muezzinId?: MuezzinId) => Promise<void>;
  toggleMuezzinPlayback: (muezzinId?: MuezzinId) => Promise<void>;
  pauseAdhan: () => void;
  resumeAdhan: () => Promise<void>;
  seekAdhan: (seconds: number) => void;
  stopAdhan: () => void;
}

const AdhanContext = createContext<AdhanContextValue | null>(null);

// الوقت يتغير باستمرار أثناء التشغيل، فيُفصل حتى لا تُعاد رسم الشاشة كلها
const AdhanProgressContext = createContext({ currentTime: 0, duration: 0 });

export function useAdhanProgress() {
  return useContext(AdhanProgressContext);
}

function buildAlertBody(key: PrayerKey, offsetMin: number, isArabic: boolean): string {
  const meta = PRAYER_META[key];
  const prayerName = isArabic ? meta.nameAr : meta.nameEn;
  if (offsetMin > 0) {
    return isArabic
      ? `متبقي ${offsetMin} دقائق على أذان ${prayerName}`
      : `${offsetMin} minutes until ${prayerName}`;
  }
  if (key === 'sunrise') return isArabic ? 'حان الآن وقت الشروق' : 'Sunrise time has arrived';
  return isArabic
    ? `حان الآن موعد أذان ${prayerName}`
    : `It is now time for ${prayerName} Adhan`;
}

function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildCacheKey(
  dateKey: string,
  coords: Coordinates,
  method: CalculationMethodId,
  school: AsrSchoolId,
  highLat: HighLatitudeRule
): string {
  return `${dateKey}_${coords.latitude.toFixed(3)}_${coords.longitude.toFixed(3)}_${method}_${school}_${highLat}`;
}

function applyPrayerOffsetsToDay(
  day: AdhanDayTimings,
  offsets: Record<PrayerKey, number>
): AdhanDayTimings {
  return {
    ...day,
    timings: {
      fajr: applyOffsetToHHMM(day.timings.fajr, offsets.fajr || 0),
      sunrise: applyOffsetToHHMM(day.timings.sunrise, offsets.sunrise || 0),
      dhuhr: applyOffsetToHHMM(day.timings.dhuhr, offsets.dhuhr || 0),
      asr: applyOffsetToHHMM(day.timings.asr, offsets.asr || 0),
      maghrib: applyOffsetToHHMM(day.timings.maghrib, offsets.maghrib || 0),
      isha: applyOffsetToHHMM(day.timings.isha, offsets.isha || 0),
    },
  };
}

async function fetchDayFromAladhan(
  date: Date,
  coords: Coordinates,
  method: CalculationMethodId,
  school: AsrSchoolId,
  highLatitudeRule: HighLatitudeRule
): Promise<AdhanDayTimings> {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const latMethod =
    HIGH_LATITUDE_OPTIONS.find((h) => h.id === highLatitudeRule)?.aladhanCode ?? 3;
  const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${coords.latitude}&longitude=${coords.longitude}&method=${method}&school=${school}&latitudeAdjustmentMethod=${latMethod}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Aladhan fetch error');

  const json = (await res.json()) as {
    data?: {
      timings?: Record<string, string>;
      date?: {
        readable?: string;
        hijri?: {
          day?: string;
          month?: { ar?: string; en?: string };
          year?: string;
        };
      };
      meta?: { timezone?: string };
    };
  };

  const t = json.data?.timings;
  if (!t) throw new Error('Missing timings payload');
  const stripTz = (val?: string) => (val ? val.split(' ')[0] ?? '--:--' : '--:--');
  const hijri = json.data?.date?.hijri;

  let dayNameAr = '';
  let dayNameEn = '';
  let gregorianShortAr = '';
  let gregorianShortEn = '';
  try {
    dayNameAr = new Intl.DateTimeFormat('ar', { weekday: 'short' }).format(date);
    dayNameEn = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date);
    gregorianShortAr = new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'short' }).format(
      date
    );
    gregorianShortEn = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' }).format(
      date
    );
  } catch {
    // ignore Intl fallback errors
  }

  return {
    dateKey: getLocalDateKey(date),
    timings: {
      fajr: stripTz(t.Fajr),
      sunrise: stripTz(t.Sunrise),
      dhuhr: stripTz(t.Dhuhr),
      asr: stripTz(t.Asr),
      maghrib: stripTz(t.Maghrib),
      isha: stripTz(t.Isha),
    },
    hijriDateAr: hijri
      ? `${hijri.day ?? ''} ${hijri.month?.ar ?? ''} ${hijri.year ?? ''} هـ`.trim()
      : undefined,
    hijriDateEn: hijri
      ? `${hijri.day ?? ''} ${hijri.month?.en ?? ''} ${hijri.year ?? ''} AH`.trim()
      : undefined,
    gregorianReadable: json.data?.date?.readable,
    gregorianShortAr,
    gregorianShortEn,
    dayNameAr,
    dayNameEn,
    timezone: json.data?.meta?.timezone,
    isOfflineCalculated: false,
  };
}

export function AdhanProvider({ children }: { children: React.ReactNode }) {
  const { currentLanguage, t } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const { settings: appSettings } = useTasbihSettings();

  const fallbackPreset = QIBLA_CITY_PRESETS[0]!;
  const initialMemLoc = getMemorySharedLocation();

  const [settings, setSettings] = useState<AdhanSettings>(DEFAULT_ADHAN_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [location, setLocation] = useState<Coordinates>(
    initialMemLoc?.coords ?? fallbackPreset.coords
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    initialMemLoc?.presetId ?? fallbackPreset.id
  );
  const [cityNameAr, setCityNameAr] = useState<string | null>(
    initialMemLoc?.cityNameAr ?? fallbackPreset.nameAr
  );
  const [cityNameEn, setCityNameEn] = useState<string | null>(
    initialMemLoc?.cityNameEn ?? fallbackPreset.nameEn
  );
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);

  const [rawTodayTimings, setRawTodayTimings] = useState<AdhanDayTimings | null>(null);
  const [rawTomorrowTimings, setRawTomorrowTimings] = useState<AdhanDayTimings | null>(null);
  const [loadingTimings, setLoadingTimings] = useState(false);
  const [timingsError, setTimingsError] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [todayDateKey, setTodayDateKey] = useState(() => getLocalDateKey(new Date()));
  const [completedPrayersToday, setCompletedPrayersToday] = useState<
    Record<ObligatoryPrayerKey, boolean>
  >(EMPTY_COMPLETED_PRAYERS);

  const [audioSnap, setAudioSnap] = useState<AdhanAudioSnapshot>(() =>
    adhanAudioService.getSnapshot()
  );

  const lastDateKeyRef = useRef(todayDateKey);
  const lastMinuteRef = useRef(Math.floor(Date.now() / 60000));
  const firedAlertsRef = useRef<Set<string>>(new Set());

  // Initial hydration from AsyncStorage
  useEffect(() => {
    let mounted = true;
    const hydrate = async () => {
      try {
        const [rawSettings, savedLoc, rawCompleted, rawFired] = await Promise.all([
          AsyncStorage.getItem(ADHAN_SETTINGS_KEY),
          readSharedLocationAsync(),
          AsyncStorage.getItem(COMPLETED_PRAYERS_KEY),
          AsyncStorage.getItem(FIRED_ALERTS_KEY),
        ]);
        if (!mounted) return;

        if (rawSettings) {
          const parsed = JSON.parse(rawSettings) as Partial<AdhanSettings>;
          setSettings({
            ...DEFAULT_ADHAN_SETTINGS,
            ...parsed,
            favoriteMuezzins: Array.isArray(parsed.favoriteMuezzins)
              ? parsed.favoriteMuezzins
              : DEFAULT_ADHAN_SETTINGS.favoriteMuezzins,
            enabledPrayers: {
              ...DEFAULT_ADHAN_SETTINGS.enabledPrayers,
              ...(parsed.enabledPrayers ?? {}),
            },
            prayerOffsets: {
              ...DEFAULT_PRAYER_OFFSETS,
              ...(parsed.prayerOffsets ?? {}),
            },
          });
        }

        if (savedLoc) {
          setLocation(savedLoc.coords);
          setSelectedPresetId(savedLoc.presetId ?? null);
          setCityNameAr(savedLoc.cityNameAr ?? null);
          setCityNameEn(savedLoc.cityNameEn ?? null);
        }

        if (rawCompleted) {
          const parsedCompleted = JSON.parse(rawCompleted) as Record<
            string,
            Record<ObligatoryPrayerKey, boolean>
          >;
          const todayMap = parsedCompleted[lastDateKeyRef.current];
          if (todayMap) {
            setCompletedPrayersToday({ ...EMPTY_COMPLETED_PRAYERS, ...todayMap });
          }
        }

        if (rawFired) {
          const parsedFired = JSON.parse(rawFired) as string[];
          if (Array.isArray(parsedFired)) {
            firedAlertsRef.current = new Set(parsedFired);
          }
        }
      } catch {
        // ignore hydration errors
      } finally {
        if (mounted) setSettingsLoaded(true);
      }
    };
    void hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    void AsyncStorage.setItem(ADHAN_SETTINGS_KEY, JSON.stringify(settings)).catch(() => {});
    adhanAudioService.setVolume(settings.volume);
  }, [settings, settingsLoaded]);

  useEffect(() => {
    return adhanAudioService.subscribe((snap) => {
      setAudioSnap(snap);
    });
  }, []);

  useEffect(() => {
    return subscribeSharedLocation((p, originId) => {
      if (originId === 'adhan') return;
      setLocation(p.coords);
      setSelectedPresetId(p.presetId ?? null);
      setCityNameAr(p.cityNameAr ?? null);
      setCityNameEn(p.cityNameEn ?? null);
    });
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date();
      const minuteBucket = Math.floor(now.getTime() / 60000);
      if (minuteBucket !== lastMinuteRef.current) {
        lastMinuteRef.current = minuteBucket;
        setNowMs(now.getTime());
      }
      const currentKey = getLocalDateKey(now);
      if (currentKey !== lastDateKeyRef.current) {
        lastDateKeyRef.current = currentKey;
        setTodayDateKey(currentKey);
        setCompletedPrayersToday({ ...EMPTY_COMPLETED_PRAYERS });
        setRefreshTick((n) => n + 1);
      }
    }, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const todayDate = new Date();
    const tomorrowDate = new Date(todayDate.getTime() + 86_400_000);
    const todayKey = getLocalDateKey(todayDate);
    const cacheKey = buildCacheKey(
      todayKey,
      location,
      settings.calculationMethod,
      settings.asrSchool,
      settings.highLatitudeRule
    );

    const approxToday = computeLocalPrayerTimings(
      todayDate,
      location,
      settings.calculationMethod,
      settings.asrSchool,
      settings.highLatitudeRule
    );
    const approxTomorrow = computeLocalPrayerTimings(
      tomorrowDate,
      location,
      settings.calculationMethod,
      settings.asrSchool,
      settings.highLatitudeRule
    );
    setRawTodayTimings(approxToday);
    setRawTomorrowTimings(approxTomorrow);
    setTimingsError(false);

    const load = async () => {
      setLoadingTimings(true);
      let hadCache = false;
      try {
        const rawCache = await AsyncStorage.getItem(TIMINGS_CACHE_KEY);
        if (rawCache && !cancelled) {
          const parsed = JSON.parse(rawCache) as Record<
            string,
            { today: AdhanDayTimings; tomorrow?: AdhanDayTimings | null }
          >;
          const hit = parsed[cacheKey];
          if (hit?.today) {
            hadCache = true;
            setRawTodayTimings(hit.today);
            setRawTomorrowTimings(hit.tomorrow ?? approxTomorrow);
          }
        }
      } catch {
        // ignore cache read error
      }

      try {
        const [todayRes, tomorrowRes] = await Promise.all([
          fetchDayFromAladhan(
            todayDate,
            location,
            settings.calculationMethod,
            settings.asrSchool,
            settings.highLatitudeRule
          ),
          fetchDayFromAladhan(
            tomorrowDate,
            location,
            settings.calculationMethod,
            settings.asrSchool,
            settings.highLatitudeRule
          ).catch(() => null),
        ]);
        if (cancelled) return;
        setRawTodayTimings(todayRes);
        setRawTomorrowTimings(tomorrowRes);
        setTimingsError(false);
        try {
          const prevRaw = await AsyncStorage.getItem(TIMINGS_CACHE_KEY);
          const prev = prevRaw ? (JSON.parse(prevRaw) as Record<string, unknown>) : {};
          const trimmed: Record<string, unknown> = {};
          for (const k of Object.keys(prev).slice(-4)) {
            trimmed[k] = prev[k];
          }
          trimmed[cacheKey] = { today: todayRes, tomorrow: tomorrowRes };
          await AsyncStorage.setItem(TIMINGS_CACHE_KEY, JSON.stringify(trimmed));
        } catch {
          // ignore cache write error
        }
      } catch {
        if (!cancelled) {
          setTimingsError(!hadCache);
        }
      } finally {
        if (!cancelled) setLoadingTimings(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [
    location,
    settings.calculationMethod,
    settings.asrSchool,
    settings.highLatitudeRule,
    refreshTick,
  ]);

  const todayTimings = useMemo(
    () => (rawTodayTimings ? applyPrayerOffsetsToDay(rawTodayTimings, settings.prayerOffsets) : null),
    [rawTodayTimings, settings.prayerOffsets]
  );

  const tomorrowTimings = useMemo(() => {
    if (rawTomorrowTimings) {
      return applyPrayerOffsetsToDay(rawTomorrowTimings, settings.prayerOffsets);
    }
    const base = new Date(Date.now() + 86_400_000);
    const tzHours = resolveTimezoneOffsetHours(base, rawTodayTimings?.timezone);
    const localComputed = computeLocalPrayerTimings(
      base,
      location,
      settings.calculationMethod,
      settings.asrSchool,
      settings.highLatitudeRule,
      tzHours
    );
    return applyPrayerOffsetsToDay(localComputed, settings.prayerOffsets);
  }, [
    rawTomorrowTimings,
    rawTodayTimings?.timezone,
    location,
    settings.calculationMethod,
    settings.asrSchool,
    settings.highLatitudeRule,
    settings.prayerOffsets,
  ]);

  const tomorrowFajr = tomorrowTimings?.timings.fajr ?? todayTimings?.timings.fajr ?? null;

  const weekTimings = useMemo<AdhanDayTimings[]>(() => {
    const days: AdhanDayTimings[] = [];
    const baseNow = new Date();
    const tzHours = resolveTimezoneOffsetHours(baseNow, rawTodayTimings?.timezone);

    for (let i = 0; i < 7; i++) {
      if (i === 0 && todayTimings) {
        days.push(todayTimings);
        continue;
      }
      if (i === 1 && tomorrowTimings) {
        days.push(tomorrowTimings);
        continue;
      }
      const d = new Date(baseNow.getFullYear(), baseNow.getMonth(), baseNow.getDate() + i);
      const computed = computeLocalPrayerTimings(
        d,
        location,
        settings.calculationMethod,
        settings.asrSchool,
        settings.highLatitudeRule,
        tzHours
      );
      days.push(applyPrayerOffsetsToDay(computed, settings.prayerOffsets));
    }
    return days;
  }, [
    todayTimings,
    tomorrowTimings,
    rawTodayTimings?.timezone,
    location,
    settings.calculationMethod,
    settings.asrSchool,
    settings.highLatitudeRule,
    settings.prayerOffsets,
  ]);

  const sunnahMilestones = useMemo<SunnahMilestones | null>(() => {
    if (!todayTimings) return null;
    return computeSunnahMilestones(todayTimings.timings, tomorrowFajr);
  }, [todayTimings, tomorrowFajr]);

  const updateSettings = useCallback((partial: Partial<AdhanSettings>) => {
    setSettings((prev) => ({
      ...prev,
      ...partial,
      enabledPrayers: partial.enabledPrayers
        ? { ...prev.enabledPrayers, ...partial.enabledPrayers }
        : prev.enabledPrayers,
      prayerOffsets: partial.prayerOffsets
        ? { ...prev.prayerOffsets, ...partial.prayerOffsets }
        : prev.prayerOffsets,
    }));
  }, []);

  const updatePrayerOffset = useCallback(
    (key: PrayerKey, deltaOrValue: number, mode: 'delta' | 'set' = 'delta') => {
      if (appSettings.vibrationEnabled) {
        hapticService.trigger('select');
      }
      setSettings((prev) => {
        const current = prev.prayerOffsets[key] || 0;
        const nextVal = mode === 'set' ? deltaOrValue : current + deltaOrValue;
        const clamped = Math.max(-15, Math.min(15, Math.round(nextVal)));
        return {
          ...prev,
          prayerOffsets: {
            ...prev.prayerOffsets,
            [key]: clamped,
          },
        };
      });
    },
    [appSettings.vibrationEnabled]
  );

  const resetPrayerOffsets = useCallback(() => {
    if (appSettings.vibrationEnabled) {
      hapticService.trigger('select');
    }
    setSettings((prev) => ({
      ...prev,
      prayerOffsets: { ...DEFAULT_PRAYER_OFFSETS },
    }));
  }, [appSettings.vibrationEnabled]);

  const togglePrayerAlert = useCallback(
    (key: PrayerKey) => {
      if (appSettings.vibrationEnabled) {
        hapticService.trigger('select');
      }
      setSettings((prev) => ({
        ...prev,
        enabledPrayers: {
          ...prev.enabledPrayers,
          [key]: !prev.enabledPrayers[key],
        },
      }));
    },
    [appSettings.vibrationEnabled]
  );

  const togglePrayerCompleted = useCallback(
    (key: ObligatoryPrayerKey) => {
      if (appSettings.vibrationEnabled) {
        hapticService.trigger('select');
      }
      setCompletedPrayersToday((prev) => {
        const next = {
          ...prev,
          [key]: !prev[key],
        };
        void (async () => {
          try {
            const raw = await AsyncStorage.getItem(COMPLETED_PRAYERS_KEY);
            const existing = raw ? (JSON.parse(raw) as Record<string, typeof next>) : {};
            const trimmed: Record<string, typeof next> = {};
            for (const k of Object.keys(existing).slice(-6)) {
              trimmed[k] = existing[k]!;
            }
            trimmed[todayDateKey] = next;
            await AsyncStorage.setItem(COMPLETED_PRAYERS_KEY, JSON.stringify(trimmed));
          } catch {
            // ignore
          }
        })();
        return next;
      });
    },
    [appSettings.vibrationEnabled, todayDateKey]
  );

  const completedPrayerCount = useMemo(
    () => OBLIGATORY_PRAYERS.filter((k) => completedPrayersToday[k]).length,
    [completedPrayersToday]
  );

  const toggleFavoriteMuezzin = useCallback(
    (id: MuezzinId) => {
      if (appSettings.vibrationEnabled) {
        hapticService.trigger('select');
      }
      setSettings((prev) => {
        const exists = prev.favoriteMuezzins.includes(id);
        return {
          ...prev,
          favoriteMuezzins: exists
            ? prev.favoriteMuezzins.filter((fav) => fav !== id)
            : [...prev.favoriteMuezzins, id],
        };
      });
    },
    [appSettings.vibrationEnabled]
  );

  const selectCityPreset = useCallback(
    (preset: CityPreset) => {
      if (appSettings.vibrationEnabled) {
        hapticService.trigger('select');
      }
      setLocation(preset.coords);
      setSelectedPresetId(preset.id);
      setCityNameAr(preset.nameAr);
      setCityNameEn(preset.nameEn);
      void writeSharedLocation(
        {
          coords: preset.coords,
          presetId: preset.id,
          cityNameAr: preset.nameAr,
          cityNameEn: preset.nameEn,
          source: 'preset',
        },
        'adhan'
      );
    },
    [appSettings.vibrationEnabled]
  );

  const setCustomCoordinates = useCallback(
    (coords: Coordinates, label?: string) => {
      if (!isValidCoordinates(coords)) return false;
      const normalized: Coordinates = {
        latitude: Number(coords.latitude.toFixed(6)),
        longitude: Number(coords.longitude.toFixed(6)),
      };
      const cleanLabel = label?.trim() || null;
      if (appSettings.vibrationEnabled) {
        hapticService.trigger('select');
      }
      setLocation(normalized);
      setSelectedPresetId(null);
      setCityNameAr(cleanLabel);
      setCityNameEn(cleanLabel);
      void writeSharedLocation(
        {
          coords: normalized,
          presetId: null,
          cityNameAr: cleanLabel,
          cityNameEn: cleanLabel,
          source: 'manual',
        },
        'adhan'
      );
      return true;
    },
    [appSettings.vibrationEnabled]
  );

  const requestLocation = useCallback(() => {
    if (appSettings.vibrationEnabled) {
      hapticService.trigger('select');
    }
    void (async () => {
      setIsLoadingLocation(true);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setIsLoadingLocation(false);
          Alert.alert(
            isArabic ? 'الموقع غير متاح' : 'Location unavailable',
            isArabic
              ? 'يرجى السماح بالوصول للموقع أو اختيار مدينتك من القائمة'
              : 'Please allow location permission or choose a city preset.'
          );
          return;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const coords: Coordinates = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        };
        setLocation(coords);
        setSelectedPresetId(null);
        setCityNameAr(null);
        setCityNameEn(null);
        setIsLoadingLocation(false);
        await writeSharedLocation(
          {
            coords,
            presetId: null,
            cityNameAr: null,
            cityNameEn: null,
            source: 'gps',
          },
          'adhan'
        );
      } catch {
        setIsLoadingLocation(false);
        Alert.alert(
          isArabic ? 'تعذر تحديد الموقع' : 'GPS Error',
          isArabic
            ? 'تعذر تحديد موقعك تلقائياً، يمكنك اختيار مدينتك من القائمة'
            : 'Could not determine GPS location. Please choose a city preset.'
        );
      }
    })();
  }, [appSettings.vibrationEnabled, isArabic]);

  const playMuezzin = useCallback(
    async (muezzinId?: MuezzinId) => {
      const targetId = muezzinId ?? settings.muezzinId;
      if (appSettings.vibrationEnabled) {
        hapticService.trigger('select');
      }
      await adhanAudioService.play(targetId, settings.volume);
    },
    [settings.muezzinId, settings.volume, appSettings.vibrationEnabled]
  );

  const pauseAdhan = useCallback(() => {
    if (appSettings.vibrationEnabled) {
      hapticService.trigger('select');
    }
    adhanAudioService.pause();
  }, [appSettings.vibrationEnabled]);

  const resumeAdhan = useCallback(async () => {
    if (appSettings.vibrationEnabled) {
      hapticService.trigger('select');
    }
    const ok = await adhanAudioService.resume();
    if (!ok) {
      await playMuezzin(audioSnap.activeMuezzinId ?? settings.muezzinId);
    }
  }, [appSettings.vibrationEnabled, audioSnap.activeMuezzinId, playMuezzin, settings.muezzinId]);

  const toggleMuezzinPlayback = useCallback(
    async (muezzinId?: MuezzinId) => {
      const targetId = muezzinId ?? settings.muezzinId;
      if (audioSnap.activeMuezzinId === targetId) {
        if (audioSnap.isPlaying) {
          pauseAdhan();
          return;
        }
        if (audioSnap.isPaused) {
          await resumeAdhan();
          return;
        }
      }
      await playMuezzin(targetId);
    },
    [
      audioSnap.activeMuezzinId,
      audioSnap.isPaused,
      audioSnap.isPlaying,
      pauseAdhan,
      playMuezzin,
      resumeAdhan,
      settings.muezzinId,
    ]
  );

  const seekAdhan = useCallback((seconds: number) => {
    adhanAudioService.seek(seconds);
  }, []);

  const stopAdhan = useCallback(() => {
    if (appSettings.vibrationEnabled) {
      hapticService.trigger('select');
    }
    adhanAudioService.stop();
  }, [appSettings.vibrationEnabled]);

  const nextPrayer = useMemo<NextPrayerInfo | null>(() => {
    if (!todayTimings) return null;
    const cityClock = getNowInTimezone(nowMs, todayTimings.timezone);
    const nowSecOfDay =
      cityClock.hours * 3600 + cityClock.minutes * 60 + cityClock.seconds;

    const todayEvents: { key: PrayerKey; time24: string; sec: number }[] = [];
    for (const key of PRAYER_ORDER) {
      const time24 = todayTimings.timings[key];
      const mins = parseHHMMToMinutes(time24);
      if (mins !== null) {
        todayEvents.push({ key, time24, sec: mins * 60 });
      }
    }
    if (todayEvents.length === 0) return null;

    const upcomingIdx = todayEvents.findIndex((ev) => ev.sec > nowSecOfDay);
    if (upcomingIdx >= 0) {
      const target = todayEvents[upcomingIdx]!;
      const prevSec =
        upcomingIdx > 0
          ? todayEvents[upcomingIdx - 1]!.sec
          : Math.max(0, todayEvents[todayEvents.length - 1]!.sec - 86400);
      const totalSpan = Math.max(1, target.sec - prevSec);
      const elapsed = Math.max(0, nowSecOfDay - prevSec);
      const remainingSeconds = Math.max(0, target.sec - nowSecOfDay);
      return {
        key: target.key,
        time24: target.time24,
        isTomorrow: false,
        remainingSeconds,
        formattedCountdown: formatCountdownHMS(remainingSeconds),
        progressPercent: Math.min(100, Math.max(0, (elapsed / totalSpan) * 100)),
      };
    }

    const fajrStr = tomorrowFajr || todayTimings.timings.fajr;
    const fajrMins = parseHHMMToMinutes(fajrStr) ?? 300;
    const ishaSec = todayEvents[todayEvents.length - 1]!.sec;
    const tomorrowFajrSec = 86400 + fajrMins * 60;
    const remainingSeconds = Math.max(0, tomorrowFajrSec - nowSecOfDay);
    const totalSpan = Math.max(1, tomorrowFajrSec - ishaSec);
    const elapsed = Math.max(0, nowSecOfDay - ishaSec);

    return {
      key: 'fajr',
      time24: fajrStr,
      isTomorrow: true,
      remainingSeconds,
      formattedCountdown: formatCountdownHMS(remainingSeconds),
      progressPercent: Math.min(100, Math.max(0, (elapsed / totalSpan) * 100)),
    };
  }, [todayTimings, tomorrowFajr, nowMs]);

  const testAdhanAlert = useCallback(async () => {
    const nextMeta = nextPrayer ? PRAYER_META[nextPrayer.key] : PRAYER_META.fajr;
    const prayerName = isArabic ? nextMeta.nameAr : nextMeta.nameEn;
    const body = isArabic
      ? `تنبيه تجريبي: حان الآن موعد أذان ${prayerName}`
      : `Test alert: Time for ${prayerName} Adhan`;

    if (Platform.OS !== 'web') {
      void sendAdhanNotification(t('appName') || 'سبّح', body, `adhan-test-${Date.now()}`);
    }
    if (appSettings.vibrationEnabled) {
      hapticService.trigger('complete');
    }
    await playMuezzin(settings.muezzinId);
  }, [appSettings.vibrationEnabled, isArabic, nextPrayer, playMuezzin, settings.muezzinId, t]);

  useEffect(() => {
    if (!settings.notificationsEnabled || !todayTimings) return;
    const cityClock = getNowInTimezone(nowMs, todayTimings.timezone);
    const currentSeconds =
      cityClock.hours * 3600 + cityClock.minutes * 60 + cityClock.seconds;
    const offsetSec = settings.preAdhanOffsetMin * 60;

    for (const key of PRAYER_ORDER) {
      if (!settings.enabledPrayers[key]) continue;
      const mins = parseHHMMToMinutes(todayTimings.timings[key]);
      if (mins === null) continue;

      const triggerSec = mins * 60 - offsetSec;
      if (currentSeconds >= triggerSec && currentSeconds < triggerSec + 60) {
        const alertId = `${cityClock.dateKey}_${key}_${settings.preAdhanOffsetMin}`;
        if (firedAlertsRef.current.has(alertId)) continue;

        firedAlertsRef.current.add(alertId);
        const list = Array.from(firedAlertsRef.current).slice(-24);
        firedAlertsRef.current = new Set(list);
        void AsyncStorage.setItem(FIRED_ALERTS_KEY, JSON.stringify(list)).catch(() => {});

        const body = buildAlertBody(key, settings.preAdhanOffsetMin, isArabic);

        if (!isAdhanScheduleActive()) {
          void sendAdhanNotification(t('appName') || 'سبّح', body, `adhan-${alertId}`);
        }

        if (appSettings.vibrationEnabled) {
          hapticService.trigger('complete');
        }

        if (settings.autoPlayAdhan && settings.preAdhanOffsetMin === 0 && key !== 'sunrise') {
          const targetMuezzin =
            key === 'fajr' && settings.useSeparateFajrAdhan
              ? settings.fajrMuezzinId
              : settings.muezzinId;
          void adhanAudioService.play(targetMuezzin, settings.volume);
        }
      }
    }
  }, [
    nowMs,
    todayTimings,
    settings.notificationsEnabled,
    settings.enabledPrayers,
    settings.preAdhanOffsetMin,
    settings.autoPlayAdhan,
    settings.muezzinId,
    settings.fajrMuezzinId,
    settings.useSeparateFajrAdhan,
    settings.volume,
    isArabic,
    appSettings.vibrationEnabled,
    t,
  ]);

  // تنبيهات الأسبوع القادم تُسلَّم للنظام لتصل والتطبيق مغلق
  const [scheduleTick, setScheduleTick] = useState(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setScheduleTick((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    const alerts: ScheduledAdhanAlert[] = [];
    if (settings.notificationsEnabled) {
      const now = Date.now();
      for (const day of weekTimings) {
        const [year, month, date] = day.dateKey.split('-').map(Number);
        if (!year || !month || !date) continue;
        const tzHours = resolveTimezoneOffsetHours(
          new Date(year, month - 1, date, 12),
          day.timezone ?? todayTimings?.timezone
        );
        for (const key of PRAYER_ORDER) {
          if (!settings.enabledPrayers[key]) continue;
          const mins = parseHHMMToMinutes(day.timings[key]);
          if (mins === null) continue;
          const at =
            Date.UTC(year, month - 1, date) +
            (mins - settings.preAdhanOffsetMin - tzHours * 60) * 60_000;
          if (at <= now) continue;
          alerts.push({
            id: `${day.dateKey}_${key}`,
            date: new Date(at),
            title: t('appName') || 'سبّح',
            body: buildAlertBody(key, settings.preAdhanOffsetMin, isArabic),
          });
        }
      }
    }
    void syncAdhanSchedule(alerts);
  }, [
    settingsLoaded,
    settings.notificationsEnabled,
    settings.enabledPrayers,
    settings.preAdhanOffsetMin,
    weekTimings,
    todayTimings?.timezone,
    isArabic,
    t,
    scheduleTick,
  ]);

  /** يطلب إذن الإشعارات ثم يعيد الجدولة */
  const requestPrayerAlertPermission = useCallback(async () => {
    if (await requestNotificationPermission()) setScheduleTick((n) => n + 1);
  }, []);

  const refreshTimings = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  const value = useMemo<AdhanContextValue>(
    () => ({
      settings,
      location,
      selectedPresetId,
      cityNameAr,
      cityNameEn,
      isLoadingLocation,
      todayTimings,
      tomorrowTimings,
      tomorrowFajr,
      weekTimings,
      sunnahMilestones,
      loadingTimings,
      timingsError,
      isUsingOfflineCalc: Boolean(todayTimings?.isOfflineCalculated),
      nextPrayer,
      completedPrayersToday,
      completedPrayerCount,
      isAdhanPlaying: audioSnap.isPlaying,
      isAdhanPaused: audioSnap.isPaused,
      isAdhanLoading: audioSnap.isLoading,
      playingMuezzinId: audioSnap.activeMuezzinId,
      usedFallbackChime: audioSnap.usedFallbackChime,
      updateSettings,
      updatePrayerOffset,
      resetPrayerOffsets,
      togglePrayerAlert,
      togglePrayerCompleted,
      toggleFavoriteMuezzin,
      selectCityPreset,
      setCustomCoordinates,
      requestLocation,
      refreshTimings,
      requestPrayerAlertPermission,
      testAdhanAlert,
      playMuezzin,
      toggleMuezzinPlayback,
      pauseAdhan,
      resumeAdhan,
      seekAdhan,
      stopAdhan,
    }),
    [
      settings,
      location,
      selectedPresetId,
      cityNameAr,
      cityNameEn,
      isLoadingLocation,
      todayTimings,
      tomorrowTimings,
      tomorrowFajr,
      weekTimings,
      sunnahMilestones,
      loadingTimings,
      timingsError,
      nextPrayer,
      completedPrayersToday,
      completedPrayerCount,
      audioSnap.isPlaying,
      audioSnap.isPaused,
      audioSnap.isLoading,
      audioSnap.activeMuezzinId,
      audioSnap.usedFallbackChime,
      updateSettings,
      updatePrayerOffset,
      resetPrayerOffsets,
      togglePrayerAlert,
      togglePrayerCompleted,
      toggleFavoriteMuezzin,
      selectCityPreset,
      setCustomCoordinates,
      requestLocation,
      refreshTimings,
      requestPrayerAlertPermission,
      testAdhanAlert,
      playMuezzin,
      toggleMuezzinPlayback,
      pauseAdhan,
      resumeAdhan,
      seekAdhan,
      stopAdhan,
    ]
  );

  const progress = useMemo(
    () => ({ currentTime: audioSnap.currentTime, duration: audioSnap.duration }),
    [audioSnap.currentTime, audioSnap.duration]
  );

  return (
    <AdhanContext.Provider value={value}>
      <AdhanProgressContext.Provider value={progress}>{children}</AdhanProgressContext.Provider>
    </AdhanContext.Provider>
  );
}

export function useAdhanStore(): AdhanContextValue {
  const ctx = useContext(AdhanContext);
  if (!ctx) {
    throw new Error('useAdhanStore must be used inside AdhanProvider');
  }
  return ctx;
}

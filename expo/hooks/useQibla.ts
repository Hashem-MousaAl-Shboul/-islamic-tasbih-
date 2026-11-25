import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import {
  getQiblaBearing,
  getDistanceToKaaba,
  getQiblaMetrics,
  angularDifference,
  normalizeAngle,
  isValidCoordinates,
  type Coordinates,
} from '@/utils/qiblaUtils';
import {
  QIBLA_CITY_PRESETS,
  getMemorySharedLocation,
  readSharedLocationAsync,
  subscribeSharedLocation,
  writeSharedLocation,
  type CityPreset,
  type SharedLocationSource,
} from '@/utils/locationSync';

export { QIBLA_CITY_PRESETS, type CityPreset };

export type CompassAccuracy = 'low' | 'medium' | 'high' | 'unavailable';

export interface QiblaState {
  location: Coordinates | null;
  selectedPresetId: string | null;
  cityNameAr: string | null;
  cityNameEn: string | null;
  locationSource: SharedLocationSource;
  qiblaBearing: number | null;
  distanceToKaaba: number | null;
  isAtKaaba: boolean;
  heading: number | null;
  manualHeading: number;
  hasOrientationSensor: boolean;
  relativeAngle: number;
  signedDelta: number;
  accuracy: CompassAccuracy;
  magneticField: null;
  isAligned: boolean;
  isLoadingLocation: boolean;
  error: string | null;
  permissionDenied: boolean;
}

export interface QiblaActions {
  refreshLocation: () => Promise<void>;
  selectCityPreset: (preset: CityPreset) => void;
  setCustomCoordinates: (coords: Coordinates, label?: string) => boolean;
  setManualHeading: (deg: number) => void;
}

const LOCATION_REFRESH_COOLDOWN_MS = 60 * 1000;
const HEADING_SMOOTHING_FACTOR = 0.22;
const ALIGNED_THRESHOLD_DEG = 5;
const ALIGNED_HYSTERESIS_DEG = 9;
const HAPTIC_COOLDOWN_MS = 3000;

function mapCompassAccuracy(accuracy: number): CompassAccuracy {
  switch (accuracy) {
    case 3:
      return 'high';
    case 2:
      return 'medium';
    case 1:
      return 'low';
    default:
      return 'unavailable';
  }
}

function smoothAngle(current: number, target: number, factor: number): number {
  const difference = angularDifference(target, current);
  return normalizeAngle(current + difference * factor);
}

export function useQibla(options?: { watchHeading?: boolean }): QiblaState & QiblaActions {
  const shouldWatchHeading = options?.watchHeading ?? true;
  const mem = getMemorySharedLocation();
  const [location, setLocation] = useState<Coordinates | null>(mem?.coords ?? null);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    mem?.presetId ?? null
  );
  const [cityNameAr, setCityNameAr] = useState<string | null>(mem?.cityNameAr ?? null);
  const [cityNameEn, setCityNameEn] = useState<string | null>(mem?.cityNameEn ?? null);
  const [locationSource, setLocationSource] = useState<SharedLocationSource>(
    mem?.source ?? 'default'
  );

  const [qiblaBearing, setQiblaBearing] = useState<number | null>(() =>
    mem?.coords ? getQiblaBearing(mem.coords) : null
  );
  const [distanceToKaaba, setDistanceToKaaba] = useState<number | null>(() =>
    mem?.coords ? getDistanceToKaaba(mem.coords) : null
  );
  const [isAtKaaba, setIsAtKaaba] = useState<boolean>(false);

  const [heading, setHeading] = useState<number | null>(null);
  const [manualHeading, setManualHeading] = useState<number>(0);
  const [accuracy, setAccuracy] = useState<CompassAccuracy>('unavailable');
  const [isAligned, setIsAligned] = useState(false);
  const [isLoadingLocation, setIsLoadingLocation] = useState(!mem);
  const [error, setError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const qiblaBearingRef = useRef<number | null>(qiblaBearing);
  const smoothedHeadingRef = useRef<number | null>(null);
  const isAlignedRef = useRef(false);
  const lastHapticTimeRef = useRef(0);
  const lastLocationRefreshRef = useRef(0);
  const headingSubscriptionRef = useRef<Location.LocationSubscription | null>(null);

  const applyLocationMetrics = useCallback((coords: Coordinates) => {
    const metrics = getQiblaMetrics(coords);
    qiblaBearingRef.current = metrics.bearing;
    setLocation(coords);
    setQiblaBearing(metrics.bearing);
    setDistanceToKaaba(metrics.distanceKm);
    setIsAtKaaba(metrics.isAtKaaba);
  }, []);

  useEffect(() => {
    return subscribeSharedLocation((p, originId) => {
      if (originId === 'qibla') return;
      applyLocationMetrics(p.coords);
      setSelectedPresetId(p.presetId ?? null);
      setCityNameAr(p.cityNameAr ?? null);
      setCityNameEn(p.cityNameEn ?? null);
      setLocationSource(p.source ?? 'preset');
      setError(null);
      setPermissionDenied(false);
      setIsLoadingLocation(false);
    });
  }, [applyLocationMetrics]);

  const refreshLocation = useCallback(async () => {
    const now = Date.now();
    if (now - lastLocationRefreshRef.current < LOCATION_REFRESH_COOLDOWN_MS) {
      return;
    }
    lastLocationRefreshRef.current = now;
    setIsLoadingLocation(true);
    setError(null);
    setPermissionDenied(false);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        setError('permission');
        const saved = await readSharedLocationAsync();
        if (saved) {
          applyLocationMetrics(saved.coords);
          setSelectedPresetId(saved.presetId ?? null);
          setCityNameAr(saved.cityNameAr ?? null);
          setCityNameEn(saved.cityNameEn ?? null);
          setLocationSource(saved.source ?? 'preset');
        } else {
          const fallback = QIBLA_CITY_PRESETS[0]!;
          applyLocationMetrics(fallback.coords);
          setSelectedPresetId(fallback.id);
          setCityNameAr(fallback.nameAr);
          setCityNameEn(fallback.nameEn);
          setLocationSource('default');
        }
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const coords: Coordinates = {
        latitude: Number(position.coords.latitude.toFixed(6)),
        longitude: Number(position.coords.longitude.toFixed(6)),
      };

      applyLocationMetrics(coords);
      setSelectedPresetId(null);
      setCityNameAr(null);
      setCityNameEn(null);
      setLocationSource('gps');

      void writeSharedLocation(
        {
          coords,
          presetId: null,
          cityNameAr: null,
          cityNameEn: null,
          source: 'gps',
        },
        'qibla'
      );
    } catch (e) {
      console.log('[Qibla] Location error:', e);
      setError('location');
      const saved = await readSharedLocationAsync();
      if (saved) {
        applyLocationMetrics(saved.coords);
      } else if (!location) {
        const fallback = QIBLA_CITY_PRESETS[0]!;
        applyLocationMetrics(fallback.coords);
        setSelectedPresetId(fallback.id);
        setCityNameAr(fallback.nameAr);
        setCityNameEn(fallback.nameEn);
        setLocationSource('default');
      }
    } finally {
      setIsLoadingLocation(false);
    }
  }, [applyLocationMetrics, location]);

  const selectCityPreset = useCallback(
    (preset: CityPreset) => {
      applyLocationMetrics(preset.coords);
      setSelectedPresetId(preset.id);
      setCityNameAr(preset.nameAr);
      setCityNameEn(preset.nameEn);
      setLocationSource('preset');
      setError(null);
      setPermissionDenied(false);
      setIsLoadingLocation(false);
      if (Platform.OS !== 'web') {
        void Haptics.selectionAsync().catch(() => {});
      }
      void writeSharedLocation(
        {
          coords: preset.coords,
          presetId: preset.id,
          cityNameAr: preset.nameAr,
          cityNameEn: preset.nameEn,
          source: 'preset',
        },
        'qibla'
      );
    },
    [applyLocationMetrics]
  );

  const setCustomCoordinates = useCallback(
    (coords: Coordinates, label?: string) => {
      if (!isValidCoordinates(coords)) return false;
      const normalized: Coordinates = {
        latitude: Number(coords.latitude.toFixed(6)),
        longitude: Number(coords.longitude.toFixed(6)),
      };
      const cleanLabel = label?.trim() || null;
      applyLocationMetrics(normalized);
      setSelectedPresetId(null);
      setCityNameAr(cleanLabel);
      setCityNameEn(cleanLabel);
      setLocationSource('manual');
      setError(null);
      setPermissionDenied(false);
      setIsLoadingLocation(false);
      if (Platform.OS !== 'web') {
        void Haptics.selectionAsync().catch(() => {});
      }
      void writeSharedLocation(
        {
          coords: normalized,
          presetId: null,
          cityNameAr: cleanLabel,
          cityNameEn: cleanLabel,
          source: 'manual',
        },
        'qibla'
      );
      return true;
    },
    [applyLocationMetrics]
  );

  useEffect(() => {
    if (Platform.OS === 'web') {
      setIsLoadingLocation(false);
      setAccuracy('unavailable');
      return;
    }

    lastLocationRefreshRef.current = 0;
    void (async () => {
      const saved = await readSharedLocationAsync();
      if (saved && saved.source === 'preset') {
        applyLocationMetrics(saved.coords);
        setSelectedPresetId(saved.presetId ?? null);
        setCityNameAr(saved.cityNameAr ?? null);
        setCityNameEn(saved.cityNameEn ?? null);
        setLocationSource('preset');
        setIsLoadingLocation(false);
      } else {
        await refreshLocation();
      }
    })();

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void refreshLocation();
      }
    };
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, [applyLocationMetrics, refreshLocation]);

  useEffect(() => {
    if (Platform.OS === 'web' || !shouldWatchHeading) return;
    let cancelled = false;
    let lastUiCommit = 0;

    const safeRemoveSubscription = (sub: Location.LocationSubscription | null) => {
      if (!sub) return;
      try {
        void Promise.resolve(sub.remove()).catch(() => {});
      } catch {
        // ignore
      }
    };

    const startHeading = async () => {
      if (headingSubscriptionRef.current) {
        safeRemoveSubscription(headingSubscriptionRef.current);
        headingSubscriptionRef.current = null;
      }

      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (cancelled) return;
        if (perm.status !== 'granted') {
          setAccuracy('unavailable');
          return;
        }

        const subscription = await Location.watchHeadingAsync(
          (headingData) => {
            if (cancelled) return;
            let newHeading = headingData.trueHeading;
            if (!Number.isFinite(newHeading) || newHeading < 0) {
              newHeading = headingData.magHeading;
            }
            if (!Number.isFinite(newHeading) || newHeading < 0) {
              setAccuracy('unavailable');
              return;
            }
            newHeading = normalizeAngle(newHeading);

            let smoothHeading = newHeading;
            if (smoothedHeadingRef.current === null) {
              smoothedHeadingRef.current = newHeading;
            } else {
              smoothHeading = smoothAngle(
                smoothedHeadingRef.current,
                newHeading,
                HEADING_SMOOTHING_FACTOR
              );
              smoothedHeadingRef.current = smoothHeading;
            }

            const now = Date.now();
            if (now - lastUiCommit < 65) {
              return;
            }
            lastUiCommit = now;

            setAccuracy(mapCompassAccuracy(headingData.accuracy));
            setHeading(smoothHeading);

            const bearing = qiblaBearingRef.current;
            if (bearing === null) return;
            const difference = Math.abs(angularDifference(smoothHeading, bearing));
            if (!isAlignedRef.current && difference <= ALIGNED_THRESHOLD_DEG) {
              isAlignedRef.current = true;
              setIsAligned(true);
              if (now - lastHapticTimeRef.current >= HAPTIC_COOLDOWN_MS) {
                lastHapticTimeRef.current = now;
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                  () => {}
                );
              }
            } else if (isAlignedRef.current && difference > ALIGNED_HYSTERESIS_DEG) {
              isAlignedRef.current = false;
              setIsAligned(false);
            }
          },
          () => {
            if (!cancelled) setAccuracy('unavailable');
          }
        );

        if (cancelled) {
          safeRemoveSubscription(subscription);
          return;
        }
        headingSubscriptionRef.current = subscription;
      } catch {
        if (!cancelled) {
          setAccuracy('unavailable');
          setHeading(null);
        }
      }
    };

    void startHeading();
    return () => {
      cancelled = true;
      if (headingSubscriptionRef.current) {
        safeRemoveSubscription(headingSubscriptionRef.current);
        headingSubscriptionRef.current = null;
      }
      smoothedHeadingRef.current = null;
      isAlignedRef.current = false;
      setIsAligned(false);
    };
  }, [shouldWatchHeading, permissionDenied]);

  const hasOrientationSensor = heading !== null;
  const activeHeading = hasOrientationSensor ? heading : manualHeading;
  const safeBearing = qiblaBearing ?? 0;
  const relativeAngle = normalizeAngle(safeBearing - activeHeading);
  const signedDelta = angularDifference(safeBearing, activeHeading);
  const computedAligned =
    hasOrientationSensor
      ? isAligned || isAtKaaba
      : Boolean(location) && (isAtKaaba || Math.abs(signedDelta) <= ALIGNED_THRESHOLD_DEG);

  return {
    location,
    selectedPresetId,
    cityNameAr,
    cityNameEn,
    locationSource,
    qiblaBearing,
    distanceToKaaba,
    isAtKaaba,
    heading,
    manualHeading,
    hasOrientationSensor,
    relativeAngle,
    signedDelta,
    accuracy,
    magneticField: null,
    isAligned: computedAligned,
    isLoadingLocation,
    error,
    permissionDenied,
    refreshLocation: async () => {
      lastLocationRefreshRef.current = 0;
      await refreshLocation();
    },
    selectCityPreset,
    setCustomCoordinates,
    setManualHeading,
  };
}

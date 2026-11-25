import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  KAABA_LATITUDE,
  KAABA_LONGITUDE,
  isValidCoordinates,
  type Coordinates,
} from '@/utils/qiblaUtils';

export const SAVED_LOCATION_KEY = 'qibla_saved_location';

export interface CityPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  coords: Coordinates;
}

export const QIBLA_CITY_PRESETS: CityPreset[] = [
  { id: 'makkah', nameAr: 'مكة المكرمة', nameEn: 'Makkah', coords: { latitude: KAABA_LATITUDE, longitude: KAABA_LONGITUDE } },
  { id: 'madinah', nameAr: 'المدينة المنورة', nameEn: 'Madinah', coords: { latitude: 24.4672, longitude: 39.6112 } },
  { id: 'quds', nameAr: 'القدس', nameEn: 'Jerusalem', coords: { latitude: 31.7767, longitude: 35.2345 } },
  { id: 'amman', nameAr: 'عمّان', nameEn: 'Amman', coords: { latitude: 31.9454, longitude: 35.9284 } },
  { id: 'riyadh', nameAr: 'الرياض', nameEn: 'Riyadh', coords: { latitude: 24.7136, longitude: 46.6753 } },
  { id: 'cairo', nameAr: 'القاهرة', nameEn: 'Cairo', coords: { latitude: 30.0444, longitude: 31.2357 } },
  { id: 'dubai', nameAr: 'دبي', nameEn: 'Dubai', coords: { latitude: 25.2048, longitude: 55.2708 } },
  { id: 'istanbul', nameAr: 'إسطنبول', nameEn: 'Istanbul', coords: { latitude: 41.0082, longitude: 28.9784 } },
  { id: 'kuala_lumpur', nameAr: 'كوالالمبور', nameEn: 'Kuala Lumpur', coords: { latitude: 3.139, longitude: 101.6869 } },
  { id: 'jakarta', nameAr: 'جاكرتا', nameEn: 'Jakarta', coords: { latitude: -6.2088, longitude: 106.8456 } },
  { id: 'london', nameAr: 'لندن', nameEn: 'London', coords: { latitude: 51.5072, longitude: -0.1276 } },
  { id: 'new_york', nameAr: 'نيويورك', nameEn: 'New York', coords: { latitude: 40.7128, longitude: -74.006 } },
];

export type SharedLocationSource = 'gps' | 'preset' | 'manual' | 'default';

export interface SharedLocationPayload {
  coords: Coordinates;
  presetId?: string | null;
  cityNameAr?: string | null;
  cityNameEn?: string | null;
  source?: SharedLocationSource;
}

type LocationListener = (payload: SharedLocationPayload, originId: string) => void;

const listeners = new Set<LocationListener>();
let memoryLocation: SharedLocationPayload | null = null;

function parsePayload(raw: string | null): SharedLocationPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SharedLocationPayload & { cityName?: string };
    if (!isValidCoordinates(parsed?.coords)) return null;
    const isLegacyMakkah =
      parsed.presetId === 'makkah' ||
      parsed.cityName === 'مكة المكرمة' ||
      parsed.cityNameAr === 'مكة المكرمة';
    const coords = isLegacyMakkah
      ? { latitude: KAABA_LATITUDE, longitude: KAABA_LONGITUDE }
      : parsed.coords;
    return {
      coords,
      presetId: parsed.presetId ?? (isLegacyMakkah ? 'makkah' : null),
      cityNameAr: parsed.cityNameAr ?? parsed.cityName ?? null,
      cityNameEn: parsed.cityNameEn ?? null,
      source: parsed.source ?? (parsed.presetId || parsed.cityName ? 'preset' : 'gps'),
    };
  } catch {
    return null;
  }
}

export function getMemorySharedLocation(): SharedLocationPayload | null {
  return memoryLocation;
}

export async function readSharedLocationAsync(): Promise<SharedLocationPayload | null> {
  if (memoryLocation) return memoryLocation;
  try {
    const raw = await AsyncStorage.getItem(SAVED_LOCATION_KEY);
    const parsed = parsePayload(raw);
    if (parsed) memoryLocation = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeSharedLocation(
  payload: SharedLocationPayload,
  originId: string
): Promise<void> {
  memoryLocation = payload;
  try {
    await AsyncStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => {
    try {
      fn(payload, originId);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeSharedLocation(listener: LocationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

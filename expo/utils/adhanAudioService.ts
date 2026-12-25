import { Platform } from 'react-native';
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { audioCoordinator } from '@/utils/audioCoordinator';
import { soundService } from '@/utils/soundService';

export type MuezzinId =
  | 'makkah'
  | 'madinah'
  | 'alaqsa'
  | 'alafasy'
  | 'abdulbasit'
  | 'nafees'
  | 'zahrani'
  | 'ozcan'
  | 'fajr_makkah'
  | 'chime';

export type MuezzinCategory = 'haramain' | 'reciters' | 'fajr' | 'offline';

export interface MuezzinOption {
  id: MuezzinId;
  category: MuezzinCategory;
  nameAr: string;
  nameEn: string;
  originAr: string;
  originEn: string;
  maqamAr: string;
  maqamEn: string;
  isFajrSpecial?: boolean;
  audioUrl?: string;
  fallbackUrl?: string;
}

export const MUEZZIN_OPTIONS: MuezzinOption[] = [
  {
    id: 'makkah',
    category: 'haramain',
    nameAr: 'أذان المسجد الحرام',
    nameEn: 'Masjid Al-Haram (Makkah)',
    originAr: 'مكة المكرمة',
    originEn: 'Makkah Al-Mukarramah',
    maqamAr: 'المقام الحجازي المكي',
    maqamEn: 'Hijazi Makkah Style',
    audioUrl: 'https://archive.org/download/Mp3CollectionAdzan/Adzan%20Makkah.mp3',
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a11-mansour-al-zahrani.mp3',
  },
  {
    id: 'madinah',
    category: 'haramain',
    nameAr: 'أذان المسجد النبوي',
    nameEn: 'Al-Masjid an-Nabawi (Madinah)',
    originAr: 'المدينة المنورة',
    originEn: 'Madinah Al-Munawwarah',
    maqamAr: 'الأسلوب المدني الأصيل',
    maqamEn: 'Madinah Tradition',
    audioUrl: 'https://archive.org/download/Mp3CollectionAdzan/Adzan%20Madinah.mp3',
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
  },
  {
    id: 'alaqsa',
    category: 'haramain',
    nameAr: 'أذان المسجد الأقصى',
    nameEn: 'Al-Aqsa Mosque',
    originAr: 'القدس الشريف',
    originEn: 'Al-Quds (Jerusalem)',
    maqamAr: 'الأداء الشامي الأقصى',
    maqamEn: 'Shami Al-Aqsa Style',
    audioUrl: 'https://archive.org/download/Mp3CollectionAdzan/Adzan%20%28Alaqsa%29.mp3',
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
  },
  {
    id: 'alafasy',
    category: 'reciters',
    nameAr: 'مشاري راشد العفاسي',
    nameEn: 'Mishary Rashid Alafasy',
    originAr: 'الكويت',
    originEn: 'Kuwait',
    maqamAr: 'نبرة عذبة · مقام بياتي',
    maqamEn: 'Melodic Bayati Maqam',
    audioUrl: 'https://cdn.aladhan.com/audio/adhans/a9.mp3',
    fallbackUrl:
      'https://archive.org/download/Mp3CollectionAdzan/A%20Very%20Beautiful%20Adzan%20by%20Mishary%20Al%20Afasy.mp3',
  },
  {
    id: 'abdulbasit',
    category: 'reciters',
    nameAr: 'عبد الباسط عبد الصمد',
    nameEn: 'Abdul Basit Abdus Samad',
    originAr: 'مصر',
    originEn: 'Egypt',
    maqamAr: 'المدرسة المصرية الخالدة',
    maqamEn: 'Classic Egyptian Tradition',
    audioUrl: 'https://archive.org/download/Mp3CollectionAdzan/Adzan-Abdel%20Baset.mp3',
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
  },
  {
    id: 'nafees',
    category: 'reciters',
    nameAr: 'الشيخ أحمد النفيس',
    nameEn: 'Sheikh Ahmad Al-Nafees',
    originAr: 'الكويت',
    originEn: 'Kuwait',
    maqamAr: 'صوت خاشع هادئ',
    maqamEn: 'Serene & Reverent',
    audioUrl: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a9.mp3',
  },
  {
    id: 'zahrani',
    category: 'reciters',
    nameAr: 'الشيخ منصور الزهراني',
    nameEn: 'Sheikh Mansour Al-Zahrani',
    originAr: 'المملكة العربية السعودية',
    originEn: 'Saudi Arabia',
    maqamAr: 'أداء سعودي شجي',
    maqamEn: 'Melodic Saudi Style',
    audioUrl: 'https://cdn.aladhan.com/audio/adhans/a11-mansour-al-zahrani.mp3',
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
  },
  {
    id: 'ozcan',
    category: 'reciters',
    nameAr: 'الحافظ مصطفى أوزجان',
    nameEn: 'Hafiz Mustafa Özcan',
    originAr: 'تركيا',
    originEn: 'Turkey',
    maqamAr: 'الأسلوب العثماني · صبا',
    maqamEn: 'Ottoman Saba Style',
    audioUrl: 'https://cdn.aladhan.com/audio/adhans/a2.mp3',
    fallbackUrl: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
  },
  {
    id: 'fajr_makkah',
    category: 'fajr',
    nameAr: 'أذان الفجر المكي',
    nameEn: 'Makkah Fajr Adhan',
    originAr: 'المسجد الحرام · التثويب',
    originEn: 'Makkah · Fajr Edition',
    maqamAr: 'يتضمن: الصلاة خير من النوم',
    maqamEn: 'Includes As-Salatu Khayrun Minan-Nawm',
    isFajrSpecial: true,
    audioUrl: 'https://archive.org/download/Mp3CollectionAdzan/Adzan-SubuhMakkah1.mp3',
    fallbackUrl: 'https://archive.org/download/Mp3CollectionAdzan/Adzan%20Makkah.mp3',
  },
  {
    id: 'chime',
    category: 'offline',
    nameAr: 'نغمة تنبيه هادئة',
    nameEn: 'Gentle Harmonic Chime',
    originAr: 'صوت محلي فوري',
    originEn: 'Local Offline Audio',
    maqamAr: 'يعمل 100% بدون إنترنت · نغمة هادئة',
    maqamEn: '100% Offline · Gentle Chime',
  },
];

export function getMuezzinById(id: string | null | undefined): MuezzinOption {
  return MUEZZIN_OPTIONS.find((m) => m.id === id) ?? MUEZZIN_OPTIONS[0]!;
}

export function formatAudioClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface AdhanAudioSnapshot {
  isPlaying: boolean;
  isPaused: boolean;
  isLoading: boolean;
  activeMuezzinId: MuezzinId | null;
  currentTime: number;
  duration: number;
  usedFallbackChime: boolean;
}

type StateListener = (snapshot: AdhanAudioSnapshot) => void;

class AdhanAudioService {
  private player: AudioPlayer | null = null;
  private statusSub: { remove: () => void } | null = null;
  private chimeInterval: ReturnType<typeof setInterval> | null = null;
  private chimeTimeout: ReturnType<typeof setTimeout> | null = null;
  private loadTimeout: ReturnType<typeof setTimeout> | null = null;
  private playSessionToken = 0;
  private volume = 0.85;

  private state: AdhanAudioSnapshot = {
    isPlaying: false,
    isPaused: false,
    isLoading: false,
    activeMuezzinId: null,
    currentTime: 0,
    duration: 0,
    usedFallbackChime: false,
  };

  private listeners = new Set<StateListener>();

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const snap = { ...this.state };
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private updateState(partial: Partial<AdhanAudioSnapshot>) {
    this.state = { ...this.state, ...partial };
    this.notify();
  }

  getSnapshot(): AdhanAudioSnapshot {
    return { ...this.state };
  }

  getIsPlaying(): boolean {
    return this.state.isPlaying;
  }

  getActiveMuezzin(): MuezzinId | null {
    return this.state.activeMuezzinId;
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.player) {
      try {
        this.player.volume = this.volume;
      } catch {
        // ignore
      }
    }
  }

  private async configureAudioMode(): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
        shouldRouteThroughEarpiece: false,
      });
    } catch {
      // ignore
    }
  }

  private cleanupAudioResources() {
    if (this.loadTimeout) {
      clearTimeout(this.loadTimeout);
      this.loadTimeout = null;
    }
    if (this.chimeInterval) {
      clearInterval(this.chimeInterval);
      this.chimeInterval = null;
    }
    if (this.chimeTimeout) {
      clearTimeout(this.chimeTimeout);
      this.chimeTimeout = null;
    }
    if (this.statusSub) {
      try {
        this.statusSub.remove();
      } catch {}
      this.statusSub = null;
    }
    if (this.player) {
      const p = this.player;
      this.player = null;
      try {
        p.pause();
      } catch {}
      try {
        p.clearLockScreenControls();
      } catch {}
      try {
        p.remove();
      } catch {}
    }
  }

  stop() {
    this.playSessionToken += 1;
    this.cleanupAudioResources();

    if (
      this.state.isPlaying ||
      this.state.isPaused ||
      this.state.isLoading ||
      this.state.activeMuezzinId !== null
    ) {
      this.updateState({
        isPlaying: false,
        isPaused: false,
        isLoading: false,
        activeMuezzinId: null,
        currentTime: 0,
        duration: 0,
        usedFallbackChime: false,
      });
    }
  }

  pause() {
    if (this.player && this.state.isPlaying) {
      try {
        this.player.pause();
        this.updateState({ isPlaying: false, isPaused: true, isLoading: false });
      } catch {
        this.stop();
      }
      return;
    }
    if (this.chimeInterval && this.state.isPlaying) {
      this.stop();
    }
  }

  async resume(): Promise<boolean> {
    if (!this.player || !this.state.isPaused) return false;
    audioCoordinator.claimFocus('adhan');
    try {
      this.player.play();
      this.updateState({ isPlaying: true, isPaused: false, isLoading: false });
      return true;
    } catch {
      return false;
    }
  }

  seek(seconds: number) {
    if (!this.player || !Number.isFinite(seconds)) return;
    const dur = Number.isFinite(this.player.duration) ? this.player.duration : this.state.duration;
    const target = Math.max(0, Math.min(dur > 0 ? dur : seconds, seconds));
    try {
      void this.player.seekTo(target);
      this.updateState({ currentTime: target });
    } catch {
      // ignore
    }
  }

  private playHarmonicChime(muezzinId: MuezzinId, isFallback: boolean): boolean {
    const sessionToken = this.playSessionToken;
    this.cleanupAudioResources();
    const chimeDurationSec = 4.6;
    const startMs = Date.now();

    this.updateState({
      isPlaying: true,
      isPaused: false,
      isLoading: false,
      activeMuezzinId: muezzinId,
      currentTime: 0,
      duration: chimeDurationSec,
      usedFallbackChime: isFallback,
    });

    soundService.playCompletionSync();

    this.chimeInterval = setInterval(() => {
      if (this.playSessionToken !== sessionToken) return;
      const elapsed = Math.min(chimeDurationSec, (Date.now() - startMs) / 1000);
      this.updateState({ currentTime: elapsed });
    }, 150);

    this.chimeTimeout = setTimeout(() => {
      if (this.playSessionToken === sessionToken) {
        this.stop();
      }
    }, Math.ceil(chimeDurationSec * 1000));

    return true;
  }

  private async tryAudioUrl(
    url: string,
    muezzinId: MuezzinId,
    volume: number,
    sessionToken: number,
    fallbackUrl?: string
  ): Promise<'audio' | 'chime' | 'blocked'> {
    if (this.playSessionToken !== sessionToken) return 'blocked';

    this.cleanupAudioResources();
    this.volume = Math.max(0, Math.min(1, volume));
    this.updateState({
      isPlaying: false,
      isPaused: false,
      isLoading: true,
      activeMuezzinId: muezzinId,
      currentTime: 0,
      duration: 0,
      usedFallbackChime: false,
    });

    try {
      await this.configureAudioMode();
      if (this.playSessionToken !== sessionToken) return 'blocked';

      const player = createAudioPlayer({ uri: url }, { updateInterval: 250 });
      player.volume = this.volume;
      this.player = player;

      const handleFallback = () => {
        if (this.playSessionToken !== sessionToken || this.player !== player) return;
        if (fallbackUrl && fallbackUrl !== url) {
          void this.tryAudioUrl(fallbackUrl, muezzinId, volume, sessionToken);
        } else {
          this.playHarmonicChime(muezzinId, true);
        }
      };

      this.loadTimeout = setTimeout(() => {
        if (this.playSessionToken === sessionToken && this.state.isLoading) {
          handleFallback();
        }
      }, 14000);

      this.statusSub = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
        if (this.playSessionToken !== sessionToken || this.player !== player) return;
        if (!status.isLoaded) {
          if (status.error) {
            handleFallback();
          }
          return;
        }
        if (this.loadTimeout) {
          clearTimeout(this.loadTimeout);
          this.loadTimeout = null;
        }
        const dur = Number.isFinite(status.duration) ? status.duration : this.state.duration;
        const cur = Number.isFinite(status.currentTime) ? status.currentTime : 0;
        const playing = Boolean(status.playing);
        this.updateState({
          isPlaying: playing,
          isPaused: !playing && cur > 0 && !status.didJustFinish,
          isLoading: false,
          currentTime: cur,
          duration: dur,
        });
        if (status.didJustFinish) {
          this.stop();
        }
      });

      player.play();
      if (Platform.OS !== 'web') {
        const preset = getMuezzinById(muezzinId);
        try {
          player.setActiveForLockScreen(true, {
            title: 'الأذان',
            artist: preset.nameAr,
            albumTitle: preset.originAr,
          });
        } catch {}
      }
      return 'audio';
    } catch {
      if (this.playSessionToken !== sessionToken) return 'blocked';
      if (fallbackUrl && fallbackUrl !== url) {
        return this.tryAudioUrl(fallbackUrl, muezzinId, volume, sessionToken);
      }
      this.playHarmonicChime(muezzinId, true);
      return 'chime';
    }
  }

  async play(muezzinId: MuezzinId, volume = 0.85): Promise<'audio' | 'chime' | 'blocked'> {
    this.stop();
    audioCoordinator.claimFocus('adhan');
    const sessionToken = this.playSessionToken;
    const preset = getMuezzinById(muezzinId);

    if (!preset.audioUrl || preset.id === 'chime') {
      this.playHarmonicChime(preset.id, false);
      return 'chime';
    }

    return this.tryAudioUrl(
      preset.audioUrl,
      preset.id,
      volume,
      sessionToken,
      preset.fallbackUrl
    );
  }
}

export const adhanAudioService = new AdhanAudioService();
audioCoordinator.register('adhan', () => {
  adhanAudioService.stop();
});

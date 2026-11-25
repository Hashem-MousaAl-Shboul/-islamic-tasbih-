import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { audioCoordinator } from '@/utils/audioCoordinator';
import { soundService } from '@/utils/soundService';

export type TasbihChantId =
  | 'active'
  | 'subhanallah'
  | 'alhamdulillah'
  | 'allahuakbar'
  | 'tasbih_cycle'
  | 'istighfar'
  | 'tahlil';

export type TasbihLoopMode = 'voice_ambient' | 'voice' | 'ambient';
export type TasbihLoopPace = 'slow' | 'calm' | 'steady';

export interface TasbihChantOption {
  id: TasbihChantId;
  labelAr: string;
  labelEn: string;
  phraseAr: string;
  phraseEn: string;
}

export const TASBIH_CHANT_OPTIONS: TasbihChantOption[] = [
  {
    id: 'active',
    labelAr: 'الذكر الحالي',
    labelEn: 'Active Dhikr',
    phraseAr: 'سُبْحَانَ اللَّهِ',
    phraseEn: 'Active Dhikr',
  },
  {
    id: 'subhanallah',
    labelAr: 'سُبْحَانَ اللَّهِ',
    labelEn: 'SubhanAllah',
    phraseAr: 'سُبْحَانَ اللَّهِ',
    phraseEn: 'SubhanAllah',
  },
  {
    id: 'alhamdulillah',
    labelAr: 'الْحَمْدُ لِلَّهِ',
    labelEn: 'Alhamdulillah',
    phraseAr: 'الْحَمْدُ لِلَّهِ',
    phraseEn: 'Alhamdulillah',
  },
  {
    id: 'allahuakbar',
    labelAr: 'اللَّهُ أَكْبَرُ',
    labelEn: 'Allahu Akbar',
    phraseAr: 'اللَّهُ أَكْبَرُ',
    phraseEn: 'Allahu Akbar',
  },
  {
    id: 'tasbih_cycle',
    labelAr: 'سبحان الله · الحمد لله · الله أكبر',
    labelEn: '3-Part Tasbih Cycle',
    phraseAr: 'سُبْحَانَ اللَّهِ',
    phraseEn: 'SubhanAllah · Alhamdulillah · Allahu Akbar',
  },
  {
    id: 'istighfar',
    labelAr: 'أَسْتَغْفِرُ اللَّهَ',
    labelEn: 'Astaghfirullah',
    phraseAr: 'أَسْتَغْفِرُ اللَّهَ',
    phraseEn: 'Astaghfirullah',
  },
  {
    id: 'tahlil',
    labelAr: 'لَا إِلَٰهَ إِلَّا اللَّهُ',
    labelEn: 'La ilaha illallah',
    phraseAr: 'لَا إِلَٰهَ إِلَّا اللَّهُ',
    phraseEn: 'La ilaha illallah',
  },
];

const CYCLE_PHRASES: { ar: string; en: string }[] = [
  { ar: 'سُبْحَانَ اللَّهِ', en: 'SubhanAllah' },
  { ar: 'الْحَمْدُ لِلَّهِ', en: 'Alhamdulillah' },
  { ar: 'اللَّهُ أَكْبَرُ', en: 'Allahu Akbar' },
];

const PACE_GAP_MS: Record<TasbihLoopPace, number> = {
  slow: 4400,
  calm: 3100,
  steady: 2100,
};

const SPEECH_RATE: Record<TasbihLoopPace, number> = {
  slow: 0.72,
  calm: 0.85,
  steady: 0.96,
};

const PREFS_KEY = 'tasbih_focus_audio_prefs';

interface PersistedPrefs {
  chantId: TasbihChantId;
  mode: TasbihLoopMode;
  volume: number;
  pace: TasbihLoopPace;
}

export interface TasbihLoopState {
  isPlaying: boolean;
  chantId: TasbihChantId;
  mode: TasbihLoopMode;
  volume: number;
  pace: TasbihLoopPace;
  currentPhraseAr: string;
  currentPhraseEn: string;
  pulseTick: number;
  isSpeechSupported: boolean;
}

type Listener = (state: TasbihLoopState) => void;

function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return 0.22;
  return Math.max(0.05, Math.min(0.85, Math.round(v * 100) / 100));
}

class TasbihLoopService {
  private prefs: PersistedPrefs = {
    chantId: 'subhanallah',
    mode: 'voice_ambient',
    volume: 0.22,
    pace: 'calm',
  };
  private isPlaying = false;
  private activeDhikrAr = 'سُبْحَانَ اللَّهِ';
  private activeDhikrEn = 'SubhanAllah';
  private cycleIndex = 0;
  private pulseTick = 0;
  private sessionToken = 0;
  private beatTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<Listener>();

  constructor() {
    void this.loadPrefs();
  }

  private async loadPrefs() {
    try {
      const raw = await AsyncStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
      const validChant = TASBIH_CHANT_OPTIONS.some((c) => c.id === parsed.chantId)
        ? (parsed.chantId as TasbihChantId)
        : this.prefs.chantId;
      const validMode: TasbihLoopMode =
        parsed.mode === 'voice_ambient' || parsed.mode === 'voice' || parsed.mode === 'ambient'
          ? parsed.mode
          : this.prefs.mode;
      const validPace: TasbihLoopPace =
        parsed.pace === 'slow' || parsed.pace === 'calm' || parsed.pace === 'steady'
          ? parsed.pace
          : this.prefs.pace;
      this.prefs = {
        chantId: validChant,
        mode: validMode,
        volume: typeof parsed.volume === 'number' ? clampVolume(parsed.volume) : this.prefs.volume,
        pace: validPace,
      };
      this.emit();
    } catch {
      // ignore
    }
  }

  private savePrefs() {
    void AsyncStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs)).catch(() => {});
  }

  private resolveCurrentPhrase(): { ar: string; en: string } {
    if (this.prefs.chantId === 'active') {
      return {
        ar: this.activeDhikrAr || 'سُبْحَانَ اللَّهِ',
        en: this.activeDhikrEn || 'SubhanAllah',
      };
    }
    if (this.prefs.chantId === 'tasbih_cycle') {
      return CYCLE_PHRASES[this.cycleIndex % CYCLE_PHRASES.length]!;
    }
    const found = TASBIH_CHANT_OPTIONS.find((c) => c.id === this.prefs.chantId);
    return {
      ar: found?.phraseAr ?? 'سُبْحَانَ اللَّهِ',
      en: found?.phraseEn ?? 'SubhanAllah',
    };
  }

  getState(): TasbihLoopState {
    const phrase = this.resolveCurrentPhrase();
    return {
      isPlaying: this.isPlaying,
      chantId: this.prefs.chantId,
      mode: this.prefs.mode,
      volume: this.prefs.volume,
      pace: this.prefs.pace,
      currentPhraseAr: phrase.ar,
      currentPhraseEn: phrase.en,
      pulseTick: this.pulseTick,
      isSpeechSupported: true,
    };
  }

  private emit() {
    const snapshot = this.getState();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  setActiveDhikrContext(arabicText: string, transliteration?: string) {
    const nextAr = arabicText.trim() || 'سُبْحَانَ اللَّهِ';
    const nextEn = (transliteration || '').trim() || nextAr;
    if (this.activeDhikrAr === nextAr && this.activeDhikrEn === nextEn) return;
    this.activeDhikrAr = nextAr;
    this.activeDhikrEn = nextEn;
    if (this.prefs.chantId === 'active') {
      this.emit();
    }
  }

  private clearPendingBeat() {
    if (this.beatTimer !== null) {
      clearTimeout(this.beatTimer);
      this.beatTimer = null;
    }
    try {
      void Speech.stop();
    } catch {}
  }

  private runBeat(token: number) {
    if (!this.isPlaying || token !== this.sessionToken) return;

    this.pulseTick += 1;
    const phrase = this.resolveCurrentPhrase();
    this.emit();

    if (this.prefs.mode !== 'voice') {
      soundService.playClickSync();
    }

    const advanceAndSchedule = () => {
      if (!this.isPlaying || token !== this.sessionToken) return;
      if (this.prefs.chantId === 'tasbih_cycle') {
        this.cycleIndex = (this.cycleIndex + 1) % CYCLE_PHRASES.length;
      }
      const gap = PACE_GAP_MS[this.prefs.pace];
      this.beatTimer = setTimeout(() => {
        this.runBeat(token);
      }, gap);
    };

    if (this.prefs.mode !== 'ambient') {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        advanceAndSchedule();
      };
      try {
        Speech.speak(phrase.ar, {
          language: 'ar-SA',
          rate: SPEECH_RATE[this.prefs.pace],
          pitch: 0.95,
          volume: Math.max(0.2, Math.min(1, this.prefs.volume * 1.4)),
          onDone: done,
          onError: done,
        });
        // Safety timeout in case TTS engine omits onDone
        setTimeout(() => {
          if (!settled && token === this.sessionToken && this.isPlaying) {
            done();
          }
        }, 4200);
        return;
      } catch {
        // Fallback to timer cadence
      }
    }

    advanceAndSchedule();
  }

  play() {
    audioCoordinator.claimFocus('tasbih_loop');
    this.clearPendingBeat();
    this.sessionToken += 1;
    const token = this.sessionToken;
    this.isPlaying = true;
    this.emit();
    this.runBeat(token);
  }

  stop() {
    this.sessionToken += 1;
    this.isPlaying = false;
    this.clearPendingBeat();
    this.emit();
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.play();
    }
  }

  setChant(chantId: TasbihChantId) {
    if (this.prefs.chantId === chantId) return;
    this.prefs.chantId = chantId;
    this.cycleIndex = 0;
    this.savePrefs();
    if (this.isPlaying) {
      this.play();
    } else {
      this.emit();
    }
  }

  setMode(mode: TasbihLoopMode) {
    if (this.prefs.mode === mode) return;
    this.prefs.mode = mode;
    this.savePrefs();
    if (this.isPlaying) {
      this.play();
    } else {
      this.emit();
    }
  }

  setPace(pace: TasbihLoopPace) {
    if (this.prefs.pace === pace) return;
    this.prefs.pace = pace;
    this.savePrefs();
    if (this.isPlaying) {
      this.play();
    } else {
      this.emit();
    }
  }

  setVolume(volume: number) {
    const clamped = clampVolume(volume);
    this.prefs.volume = clamped;
    this.savePrefs();
    this.emit();
  }
}

export const tasbihLoopService = new TasbihLoopService();
audioCoordinator.register('tasbih_loop', () => {
  tasbihLoopService.stop();
});

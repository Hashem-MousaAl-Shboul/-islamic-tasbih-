import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

export type HapticPattern =
  | 'tap'
  | 'milestone'
  | 'complete'
  | 'undo'
  | 'reset'
  | 'select';

export type HapticIntensity = 'light' | 'medium' | 'strong';

class HapticService {
  private intensity: HapticIntensity = 'medium';
  private lastTapAt = 0;

  isSupported(): boolean {
    return Platform.OS !== 'web';
  }

  setIntensity(intensity: HapticIntensity): void {
    this.intensity = intensity;
  }

  getIntensity(): HapticIntensity {
    return this.intensity;
  }

  trigger(
    pattern: HapticPattern = 'tap',
    overrideIntensity?: HapticIntensity
  ): boolean {
    if (Platform.OS === 'web') return false;
    const now = Date.now();
    if (pattern === 'tap' && now - this.lastTapAt < 16) {
      return false;
    }
    if (pattern === 'tap') {
      this.lastTapAt = now;
    }

    const level = overrideIntensity ?? this.intensity;

    try {
      switch (pattern) {
        case 'complete':
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          break;
        case 'milestone':
          void Haptics.impactAsync(
            level === 'light'
              ? Haptics.ImpactFeedbackStyle.Medium
              : Haptics.ImpactFeedbackStyle.Heavy
          );
          break;
        case 'reset':
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          break;
        case 'undo':
        case 'select':
          void Haptics.selectionAsync();
          break;
        case 'tap':
        default: {
          const style =
            level === 'light'
              ? Haptics.ImpactFeedbackStyle.Light
              : level === 'strong'
                ? Haptics.ImpactFeedbackStyle.Heavy
                : Haptics.ImpactFeedbackStyle.Medium;
          void Haptics.impactAsync(style);
          break;
        }
      }
      return true;
    } catch {
      try {
        Vibration.vibrate(pattern === 'complete' ? 45 : 16);
        return true;
      } catch {
        return false;
      }
    }
  }

  cancel(): void {
    try {
      Vibration.cancel();
    } catch {
      // ignore
    }
  }
}

export const hapticService = new HapticService();

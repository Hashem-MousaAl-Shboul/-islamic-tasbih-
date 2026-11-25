import { memo, useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AudioLines, ChevronDown, ChevronUp, Pause, Play, Volume1, Volume2 } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeProvider';
import {
  TASBIH_CHANT_OPTIONS,
  tasbihLoopService,
  type TasbihLoopMode,
  type TasbihLoopPace,
  type TasbihLoopState,
} from '@/utils/tasbihLoopService';
import { hapticService } from '@/utils/hapticService';
import { androidTextFix } from '@/utils/androidOptimizations';

interface TasbihFocusAudioBarProps {
  activeDhikrAr?: string;
  activeDhikrEn?: string;
  isArabic?: boolean;
  vibrationEnabled?: boolean;
}

export const TasbihFocusAudioBar = memo(function TasbihFocusAudioBar({
  activeDhikrAr,
  activeDhikrEn,
  isArabic = true,
  vibrationEnabled = true,
}: TasbihFocusAudioBarProps) {
  const theme = useTheme();
  const [loopState, setLoopState] = useState<TasbihLoopState>(() =>
    tasbihLoopService.getState()
  );
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    return tasbihLoopService.subscribe(setLoopState);
  }, []);

  useEffect(() => {
    if (activeDhikrAr) {
      tasbihLoopService.setActiveDhikrContext(activeDhikrAr, activeDhikrEn);
    }
  }, [activeDhikrAr, activeDhikrEn]);

  const triggerHaptic = () => {
    if (vibrationEnabled) hapticService.trigger('select');
  };

  const accentBg = theme.secondary;
  const accentText = '#141006';
  const surfaceBg = theme.isGolden
    ? 'rgba(26, 22, 12, 0.9)'
    : theme.isDarkLike
      ? 'rgba(35, 40, 56, 0.9)'
      : 'rgba(255, 253, 249, 0.92)';

  const volumePct = Math.round(loopState.volume * 100);
  const displayTitle = isArabic ? loopState.currentPhraseAr : loopState.currentPhraseEn;

  const modeLabel = (mode: TasbihLoopMode) => {
    if (mode === 'voice_ambient') return isArabic ? 'صوت + خلفية' : 'Voice + Ambient';
    if (mode === 'voice') return isArabic ? 'نطق فقط' : 'Voice Only';
    return isArabic ? 'خلفية هادئة' : 'Ambient';
  };

  const paceLabel = (pace: TasbihLoopPace) => {
    if (pace === 'slow') return isArabic ? 'بطيء' : 'Slow';
    if (pace === 'calm') return isArabic ? 'هادئ' : 'Calm';
    return isArabic ? 'منتظم' : 'Steady';
  };

  return (
    <View style={styles.container}>
      {isExpanded && (
        <View
          style={[
            styles.expandedPanel,
            { backgroundColor: surfaceBg, borderColor: theme.border },
          ]}
        >
          {/* Chant selector */}
          <Text style={[styles.sectionLabel, { color: theme.textSecondary }, androidTextFix]}>
            {isArabic ? 'الذكر المكرر' : 'Focus Chant'}
          </Text>
          <View style={styles.chipsWrap}>
            {TASBIH_CHANT_OPTIONS.map((opt) => {
              const selected = loopState.chantId === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => {
                    triggerHaptic();
                    tasbihLoopService.setChant(opt.id);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? accentBg : theme.cardElevated,
                      borderColor: selected ? accentBg : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? accentText : theme.text },
                      androidTextFix,
                    ]}
                  >
                    {isArabic ? opt.labelAr : opt.labelEn}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Mode selector */}
          <Text style={[styles.sectionLabel, { color: theme.textSecondary }, androidTextFix]}>
            {isArabic ? 'وضع التكرار' : 'Mode'}
          </Text>
          <View style={styles.row3}>
            {(['voice_ambient', 'voice', 'ambient'] as TasbihLoopMode[]).map((mode) => {
              const selected = loopState.mode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  onPress={() => {
                    triggerHaptic();
                    tasbihLoopService.setMode(mode);
                  }}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: selected ? accentBg : theme.cardElevated,
                      borderColor: selected ? accentBg : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: selected ? accentText : theme.text },
                      androidTextFix,
                    ]}
                  >
                    {modeLabel(mode)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Pace + Volume */}
          <View style={styles.paceVolRow}>
            <View style={styles.halfCol}>
              <Text style={[styles.sectionLabel, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic ? 'إيقاع التكرار' : 'Breath Pace'}
              </Text>
              <View style={styles.row3}>
                {(['slow', 'calm', 'steady'] as TasbihLoopPace[]).map((pace) => {
                  const selected = loopState.pace === pace;
                  return (
                    <TouchableOpacity
                      key={pace}
                      onPress={() => {
                        triggerHaptic();
                        tasbihLoopService.setPace(pace);
                      }}
                      style={[
                        styles.segmentBtn,
                        {
                          backgroundColor: selected ? accentBg : theme.cardElevated,
                          borderColor: selected ? accentBg : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          { color: selected ? accentText : theme.text },
                          androidTextFix,
                        ]}
                      >
                        {paceLabel(pace)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.halfCol}>
              <Text style={[styles.sectionLabel, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic ? `الصوت: ${volumePct}%` : `Volume: ${volumePct}%`}
              </Text>
              <View style={styles.volButtons}>
                <TouchableOpacity
                  onPress={() => tasbihLoopService.setVolume(loopState.volume - 0.1)}
                  style={[styles.volBtn, { backgroundColor: theme.cardElevated, borderColor: theme.border }]}
                >
                  <Volume1 size={14} color={theme.text} />
                </TouchableOpacity>
                <View style={[styles.volBarTrack, { backgroundColor: theme.progressTrack }]}>
                  <View
                    style={[
                      styles.volBarFill,
                      { width: `${Math.min(100, volumePct)}%`, backgroundColor: accentBg },
                    ]}
                  />
                </View>
                <TouchableOpacity
                  onPress={() => tasbihLoopService.setVolume(loopState.volume + 0.1)}
                  style={[styles.volBtn, { backgroundColor: theme.cardElevated, borderColor: theme.border }]}
                >
                  <Volume2 size={14} color={theme.text} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Slim Bar */}
      <View
        style={[
          styles.slimBar,
          { backgroundColor: surfaceBg, borderColor: theme.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            tasbihLoopService.toggle();
          }}
          style={[
            styles.playSquare,
            {
              backgroundColor: loopState.isPlaying ? accentBg : theme.cardElevated,
            },
          ]}
        >
          {loopState.isPlaying ? (
            <Pause size={15} color={accentText} fill={accentText} />
          ) : (
            <Play size={15} color={accentBg} fill={accentBg} />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => {
            triggerHaptic();
            setIsExpanded((p) => !p);
          }}
          style={styles.barMiddle}
        >
          <AudioLines
            size={15}
            color={loopState.isPlaying ? accentBg : theme.textSecondary}
          />
          <View style={styles.barTextWrap}>
            <Text style={[styles.barTitle, { color: theme.text }, androidTextFix]} numberOfLines={1}>
              {loopState.isPlaying
                ? displayTitle
                : isArabic
                  ? 'صوت ذكر هادئ للتركيز'
                  : 'Relaxing Focus Chant'}
            </Text>
            <Text style={[styles.barSub, { color: theme.textSecondary }, androidTextFix]} numberOfLines={1}>
              {modeLabel(loopState.mode)} · {volumePct}%
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            setIsExpanded((p) => !p);
          }}
          style={[styles.chevronBtn, { backgroundColor: theme.cardElevated }]}
        >
          {isExpanded ? (
            <ChevronDown size={16} color={theme.textSecondary} />
          ) : (
            <ChevronUp size={16} color={theme.textSecondary} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  expandedPanel: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  row3: {
    flexDirection: 'row',
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '700',
  },
  paceVolRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCol: {
    flex: 1,
    gap: 6,
  },
  volButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  volBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volBarTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  volBarFill: {
    height: '100%',
  },
  slimBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 10,
  },
  playSquare: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barMiddle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barTextWrap: {
    flex: 1,
  },
  barTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  barSub: {
    fontSize: 10,
  },
  chevronBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default TasbihFocusAudioBar;

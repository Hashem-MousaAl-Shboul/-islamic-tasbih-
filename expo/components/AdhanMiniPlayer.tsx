import { memo } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Pause, Play, Radio, Square, Volume2 } from 'lucide-react-native';
import { useAdhanProgress, useAdhanStore } from '@/hooks/useAdhanStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatAudioClock, getMuezzinById } from '@/utils/adhanAudioService';
import { androidTextFix } from '@/utils/androidOptimizations';

interface AdhanMiniPlayerProps {
  onOpenAdhan?: () => void;
  bottomOffset?: number;
}

export const AdhanMiniPlayer = memo(function AdhanMiniPlayer({
  onOpenAdhan,
  bottomOffset = 92,
}: AdhanMiniPlayerProps) {
  const { currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();
  const {
    playingMuezzinId,
    isAdhanPlaying,
    isAdhanPaused,
    isAdhanLoading,
    usedFallbackChime,
    toggleMuezzinPlayback,
    stopAdhan,
  } = useAdhanStore();
  const { currentTime: adhanCurrentTime, duration: adhanDuration } = useAdhanProgress();

  if (!playingMuezzinId && !isAdhanLoading) {
    return null;
  }

  const muezzin = getMuezzinById(playingMuezzinId);
  const progress =
    adhanDuration > 0
      ? Math.min(100, Math.max(0, (adhanCurrentTime / adhanDuration) * 100))
      : 0;
  const accentColor = theme.secondary;

  return (
    <View
      style={[
        styles.wrapper,
        {
          bottom: bottomOffset,
          backgroundColor: theme.isGolden
            ? 'rgba(26, 22, 12, 0.96)'
            : theme.isDarkLike
              ? 'rgba(33, 21, 16, 0.96)'
              : 'rgba(255, 253, 249, 0.96)',
          borderColor: theme.isGolden ? accentColor : theme.border,
        },
      ]}
    >
      <View style={[styles.progressTrack, { backgroundColor: theme.progressTrack }]}>
        <View
          style={[styles.progressBar, { width: `${progress}%`, backgroundColor: accentColor }]}
        />
      </View>

      <View style={styles.row}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onOpenAdhan}
          style={styles.infoArea}
        >
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: theme.isDarkLike
                  ? 'rgba(217, 135, 77, 0.16)'
                  : 'rgba(27, 67, 50, 0.1)',
              },
            ]}
          >
            {usedFallbackChime ? (
              <Volume2 size={18} color={accentColor} />
            ) : (
              <Radio size={18} color={accentColor} />
            )}
          </View>
          <View style={styles.textWrap}>
            <Text style={[styles.statusLabel, { color: accentColor }, androidTextFix]}>
              {isAdhanLoading
                ? isArabic
                  ? 'جارٍ التحميل...'
                  : 'Loading...'
                : isAdhanPlaying
                  ? isArabic
                    ? 'يُرفع الأذان الآن'
                    : 'Playing Adhan'
                  : isAdhanPaused
                    ? isArabic
                      ? 'متوقف مؤقتاً'
                      : 'Paused'
                    : ''}
            </Text>
            <Text
              style={[styles.muezzinTitle, { color: theme.text }, androidTextFix]}
              numberOfLines={1}
            >
              {isArabic ? muezzin.nameAr : muezzin.nameEn}
            </Text>
            <Text style={[styles.clockText, { color: theme.textSecondary }]}>
              {formatAudioClock(adhanCurrentTime)} / {formatAudioClock(adhanDuration)}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.controls}>
          <TouchableOpacity
            onPress={() => void toggleMuezzinPlayback(muezzin.id)}
            style={[styles.playBtn, { backgroundColor: accentColor }]}
            accessibilityLabel={isAdhanPlaying ? 'Pause' : 'Play'}
          >
            {isAdhanLoading ? (
              <ActivityIndicator size="small" color="#120F08" />
            ) : isAdhanPlaying ? (
              <Pause size={16} color="#120F08" fill="#120F08" />
            ) : (
              <Play size={16} color="#120F08" fill="#120F08" />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={stopAdhan}
            style={[
              styles.stopBtn,
              {
                backgroundColor: theme.cardElevated,
                borderColor: theme.border,
              },
            ]}
            accessibilityLabel="Stop"
          >
            <Square size={14} color={theme.textSecondary} fill={theme.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    zIndex: 45,
  },
  progressTrack: {
    height: 3,
    width: '100%',
  },
  progressBar: {
    height: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 10,
  },
  infoArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  statusLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  muezzinTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  clockText: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AdhanMiniPlayer;

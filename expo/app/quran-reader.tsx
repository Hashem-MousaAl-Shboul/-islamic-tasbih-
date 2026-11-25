import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import {
  BookOpen,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  ScrollText,
  Square,
  X,
} from 'lucide-react-native';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import FullSurahDisplay from '@/components/FullSurahDisplay';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useReciterStore } from '@/hooks/useReciterStore';
import { useQuranStore, type ReaderDisplayMode } from '@/hooks/useQuranStore';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import { useTheme } from '@/theme/ThemeProvider';
import { RECITER_NAMES, type ReciterId } from '@/utils/ttsService';
import {
  clampPageNumber,
  clampSurahNumber,
  fetchMultiSurahTafsir,
  fetchPageVerses,
  fetchSurahVerses,
  type Verse,
} from '@/utils/quranApi';
import { getSurahByNumber, TOTAL_PAGES } from '@/utils/quranData';
import { androidTextFix } from '@/utils/androidOptimizations';

function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function QuranReaderScreen() {
  const params = useLocalSearchParams<{ surah?: string; ayah?: string; page?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();

  const { currentReciter, changeReciter } = useReciterStore();
  const {
    fontSize,
    setFontSize,
    saveLastRead,
    readerDisplayMode,
    setReaderDisplayMode,
    toggleBookmark,
    isBookmarked,
  } = useQuranStore();

  const {
    isPlaying,
    isLoading: audioLoading,
    position,
    duration,
    repeatMode,
    playSurah,
    togglePlayPause,
    stop,
    toggleRepeat,
    isCurrentSurah,
  } = useQuranAudio();

  const initialPage = params.page ? clampPageNumber(parseInt(params.page, 10) || 1) : null;
  const initialSurah = clampSurahNumber(parseInt(params.surah ?? '1', 10) || 1);
  const initialAyah = params.ayah ? parseInt(params.ayah, 10) : undefined;

  const [isPageMode, setIsPageMode] = useState(initialPage !== null);
  const [activePage, setActivePage] = useState(initialPage ?? 1);
  const [activeSurah, setActiveSurah] = useState(initialSurah);
  const [selectedAyah, setSelectedAyah] = useState<number | undefined>(initialAyah);
  const [selectedSurah, setSelectedSurah] = useState<number | undefined>(initialSurah);

  const [verses, setVerses] = useState<Verse[]>([]);
  const [surahName, setSurahName] = useState('');
  const [loadingVerses, setLoadingVerses] = useState(true);
  const [tafsirMap, setTafsirMap] = useState<Record<string, string>>({});
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showReciterModal, setShowReciterModal] = useState(false);

  const surahMeta = useMemo(() => getSurahByNumber(activeSurah), [activeSurah]);

  useEffect(() => {
    let cancelled = false;
    setLoadingVerses(true);
    const run = async () => {
      try {
        const res = isPageMode
          ? await fetchPageVerses(activePage)
          : await fetchSurahVerses(activeSurah);
        if (cancelled) return;
        setVerses(res.verses);
        setSurahName(res.surahName);
        if (res.verses[0]) {
          const first = res.verses[0];
          const meta = getSurahByNumber(first.surahNumber);
          void saveLastRead({
            surahNumber: first.surahNumber,
            surahName: meta?.name ?? res.surahName,
            surahEnglishName: meta?.englishName ?? '',
            ayahNumber: initialAyah ?? first.numberInSurah,
            page: isPageMode ? activePage : first.page,
            timestamp: Date.now(),
          });
        }
      } catch {
        if (!cancelled) setVerses([]);
      } finally {
        if (!cancelled) setLoadingVerses(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [isPageMode, activePage, activeSurah, initialAyah, saveLastRead]);

  useEffect(() => {
    if (readerDisplayMode !== 'tafsir' || verses.length === 0) return;
    let cancelled = false;
    setTafsirLoading(true);
    const sNums = Array.from(new Set(verses.map((v) => v.surahNumber)));
    void fetchMultiSurahTafsir(sNums)
      .then((map) => {
        if (!cancelled) setTafsirMap(map);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setTafsirLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [readerDisplayMode, verses]);

  const handleBack = () => {
    if (Platform.OS !== 'web' && router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/quran');
    }
  };

  const handlePrev = () => {
    if (isPageMode) {
      if (activePage > 1) setActivePage(activePage - 1);
    } else if (activeSurah > 1) {
      setActiveSurah(activeSurah - 1);
    }
  };

  const handleNext = () => {
    if (isPageMode) {
      if (activePage < TOTAL_PAGES) setActivePage(activePage + 1);
    } else if (activeSurah < 114) {
      setActiveSurah(activeSurah + 1);
    }
  };

  const handleCopyVerse = useCallback(async (v: Verse) => {
    await Clipboard.setStringAsync(`${v.arabicText} ﴿${v.surahName}: ${v.numberInSurah}﴾`);
    const k = `${v.surahNumber}-${v.numberInSurah}`;
    setCopiedKey(k);
    setTimeout(() => setCopiedKey((prev) => (prev === k ? null : prev)), 1500);
  }, []);

  const handleToggleBookmark = useCallback(
    (v: Verse) => {
      toggleBookmark({
        surahNumber: v.surahNumber,
        surahName: v.surahName,
        ayahNumber: v.numberInSurah,
        page: v.page,
        snippet: v.arabicText.slice(0, 60),
      });
    },
    [toggleBookmark]
  );

  const audioTargetSurah = isPageMode
    ? getSurahByNumber(verses[0]?.surahNumber ?? activeSurah)
    : surahMeta;
  const playingCurrent = audioTargetSurah
    ? isCurrentSurah(audioTargetSurah.number)
    : false;
  const accent = theme.secondary;

  return (
    <ThemedBackground testID="quran-reader-screen">
      <UnifiedHeader
        title={isPageMode ? `${t('page') || 'صفحة'} ${activePage}` : surahMeta?.name ?? surahName}
        subtitle={`${RECITER_NAMES[currentReciter]}`}
        onBack={handleBack}
        rightAction={
          <TouchableOpacity
            onPress={() => setShowReciterModal(true)}
            style={styles.headerReciterBtn}
          >
            <Headphones size={18} color={theme.isGolden ? '#FFD166' : '#FFFFFF'} />
          </TouchableOpacity>
        }
      />

      {/* Reader Controls Strip */}
      <View
        style={[
          styles.controlsBar,
          { backgroundColor: theme.card, borderBottomColor: theme.border },
        ]}
      >
        <View style={styles.modeGroup}>
          {(
            [
              { id: 'verses', label: isArabic ? 'آيات' : 'Verses', icon: BookOpen },
              { id: 'mushaf', label: isArabic ? 'مصحف' : 'Mushaf', icon: ScrollText },
              { id: 'tafsir', label: isArabic ? 'تفسير' : 'Tafsir', icon: BookOpenText },
            ] as const
          ).map((m) => {
            const active = readerDisplayMode === m.id;
            const Icon = m.icon;
            return (
              <TouchableOpacity
                key={m.id}
                onPress={() => setReaderDisplayMode(m.id as ReaderDisplayMode)}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: active ? theme.buttonBg : theme.cardElevated,
                    borderColor: active ? accent : theme.border,
                  },
                ]}
              >
                <Icon size={13} color={active ? theme.buttonText : theme.textSecondary} />
                <Text
                  style={[
                    styles.modeBtnText,
                    { color: active ? theme.buttonText : theme.textSecondary },
                  ]}
                >
                  {m.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.fontGroup}>
          <TouchableOpacity
            onPress={() => setFontSize(fontSize - 2)}
            style={[styles.fontBtn, { borderColor: theme.border }]}
          >
            <Minus size={14} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.fontVal, { color: theme.text }]}>{fontSize}</Text>
          <TouchableOpacity
            onPress={() => setFontSize(fontSize + 2)}
            style={[styles.fontBtn, { borderColor: theme.border }]}
          >
            <Plus size={14} color={theme.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 12) + 120 },
        ]}
      >
        {loadingVerses ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={accent} />
          </View>
        ) : (
          <FullSurahDisplay
            surahNumber={activeSurah}
            pageNumber={isPageMode ? activePage : undefined}
            verses={verses}
            fontSize={fontSize}
            selectedAyah={selectedAyah}
            selectedSurah={selectedSurah}
            displayMode={readerDisplayMode}
            tafsirMap={tafsirMap}
            tafsirLoading={tafsirLoading}
            isBookmarked={isBookmarked}
            onSelectAyah={(ayahNum, sNum) => {
              setSelectedAyah(ayahNum);
              setSelectedSurah(sNum);
            }}
            onToggleBookmark={handleToggleBookmark}
            onCopyVerse={(v) => void handleCopyVerse(v)}
            copiedAyahKey={copiedKey}
          />
        )}

        {/* Prev / Next Navigation */}
        <View style={styles.navRow}>
          <TouchableOpacity
            onPress={handlePrev}
            style={[styles.navBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <ChevronRight size={16} color={theme.text} />
            <Text style={[styles.navBtnText, { color: theme.text }]}>
              {isArabic ? 'السابق' : 'Previous'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setIsPageMode((p) => !p)}
            style={[styles.navBtn, { backgroundColor: theme.cardElevated, borderColor: theme.border }]}
          >
            <Text style={[styles.navBtnText, { color: accent }]}>
              {isPageMode
                ? isArabic
                  ? 'عرض كسورة'
                  : 'Surah View'
                : isArabic
                  ? 'وضع الصفحات'
                  : 'Page Mode'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleNext}
            style={[styles.navBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <Text style={[styles.navBtnText, { color: theme.text }]}>
              {isArabic ? 'التالي' : 'Next'}
            </Text>
            <ChevronLeft size={16} color={theme.text} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom Audio Bar */}
      {audioTargetSurah && (
        <View
          style={[
            styles.audioDock,
            {
              backgroundColor: theme.tabBar,
              borderTopColor: theme.border,
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}
        >
          <View style={styles.audioLeft}>
            <Text style={[styles.audioTitle, { color: theme.text }, androidTextFix]} numberOfLines={1}>
              {audioTargetSurah.name} · {RECITER_NAMES[currentReciter]}
            </Text>
            <Text style={[styles.audioClock, { color: theme.textSecondary }]}>
              {formatDurationMs(position)} / {formatDurationMs(duration)}
            </Text>
          </View>
          <View style={styles.audioBtns}>
            <TouchableOpacity onPress={() => void toggleRepeat()} style={styles.iconCircle}>
              {repeatMode === 'surah' ? (
                <Repeat1 size={18} color={accent} />
              ) : (
                <Repeat size={18} color={theme.textSecondary} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                playingCurrent
                  ? void togglePlayPause()
                  : void playSurah(audioTargetSurah, currentReciter)
              }
              style={[styles.playDockBtn, { backgroundColor: theme.buttonBg }]}
            >
              {playingCurrent && audioLoading ? (
                <ActivityIndicator size="small" color={theme.buttonText} />
              ) : playingCurrent && isPlaying ? (
                <Pause size={18} color={theme.buttonText} fill={theme.buttonText} />
              ) : (
                <Play size={18} color={theme.buttonText} fill={theme.buttonText} />
              )}
            </TouchableOpacity>
            {playingCurrent && (
              <TouchableOpacity onPress={() => void stop()} style={styles.iconCircle}>
                <Square size={16} color={theme.textSecondary} fill={theme.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Reciter Picker */}
      <Modal
        visible={showReciterModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReciterModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('selectReciter') || 'اختر القارئ'}
              </Text>
              <TouchableOpacity onPress={() => setShowReciterModal(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            {(Object.keys(RECITER_NAMES) as ReciterId[]).map((id) => {
              const selected = currentReciter === id;
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => {
                    void changeReciter(id);
                    setShowReciterModal(false);
                  }}
                  style={[
                    styles.reciterOption,
                    {
                      backgroundColor: selected ? theme.primaryLight : theme.cardElevated,
                      borderColor: selected ? accent : theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.reciterName, { color: theme.text }]}>
                    {RECITER_NAMES[id]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  headerReciterBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  modeGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  modeBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  fontGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fontBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontVal: {
    fontSize: 12,
    fontWeight: '800',
    minWidth: 20,
    textAlign: 'center',
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 12,
    gap: 12,
  },
  loadingWrap: {
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  navBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  audioDock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  audioLeft: {
    flex: 1,
  },
  audioTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  audioClock: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  audioBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playDockBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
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
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  reciterOption: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  reciterName: {
    fontSize: 15,
    fontWeight: '700',
  },
});

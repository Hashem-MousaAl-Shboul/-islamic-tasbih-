import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  Headphones,
  Heart,
  Pause,
  Play,
  Search,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useReciterStore } from '@/hooks/useReciterStore';
import { useQuranStore } from '@/hooks/useQuranStore';
import { useQuranAudioControls } from '@/hooks/useQuranAudio';
import { useTheme } from '@/theme/ThemeProvider';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import { IslamicStarEmblem } from '@/components/IslamicStarEmblem';
import AdBanner from '@/components/AdBanner';
import { RECITER_NAMES, type ReciterId } from '@/utils/ttsService';
import {
  fetchSurahList,
  normalizeArabicText,
  parseArabicOrLatinNumber,
  searchQuranVerses,
  toArabicDigits,
} from '@/utils/quranApi';
import {
  HIZB_STARTS,
  JUZ_STARTS,
  SURAHS,
  TOTAL_PAGES,
  getSurahByNumber,
  type SurahMeta,
} from '@/utils/quranData';
import { androidTextFix } from '@/utils/androidOptimizations';

type QuranViewTab = 'surah' | 'juz' | 'page' | 'hizb';
type SurahFilter = 'all' | 'Meccan' | 'Medinan' | 'favorites';

interface SurahRowProps {
  item: SurahMeta;
  isCurrent: boolean;
  isPlayingThis: boolean;
  isLoadingThis: boolean;
  isFav: boolean;
  ayahsLabel: string;
  meccanLabel: string;
  medinanLabel: string;
  onOpen: (num: number) => void;
  onToggleFav: (num: number) => void;
  onTogglePlay: (surah: SurahMeta) => void;
}

const SurahRowItem = memo(function SurahRowItem({
  item,
  isCurrent,
  isPlayingThis,
  isLoadingThis,
  isFav,
  ayahsLabel,
  meccanLabel,
  medinanLabel,
  onOpen,
  onToggleFav,
  onTogglePlay,
}: SurahRowProps) {
  const theme = useTheme();
  const accent = theme.secondary;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onOpen(item.number)}
      style={[
        styles.surahCard,
        {
          backgroundColor: isCurrent ? theme.primaryLight : theme.card,
          borderColor: isCurrent ? accent : theme.border,
        },
      ]}
    >
      <View
        style={[
          styles.emblemBadge,
          { backgroundColor: theme.cardElevated, borderColor: accent },
        ]}
      >
        <Text style={[styles.surahNum, { color: accent }]}>{item.number}</Text>
      </View>

      <View style={styles.surahInfo}>
        <Text style={[styles.surahArName, { color: theme.text }, androidTextFix]}>
          {item.name}
        </Text>
        <Text style={[styles.surahMeta, { color: theme.textSecondary }]}>
          {item.englishName} · {item.revelationType === 'Meccan' ? meccanLabel : medinanLabel} · {item.numberOfAyahs}{' '}
          {ayahsLabel}
        </Text>
      </View>

      <View style={styles.surahActions}>
        <TouchableOpacity
          onPress={() => onToggleFav(item.number)}
          style={styles.iconTouch}
        >
          <Heart
            size={16}
            color={isFav ? '#EF4444' : theme.textSecondary}
            fill={isFav ? '#EF4444' : 'none'}
          />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onTogglePlay(item)}
          style={[
            styles.playCircle,
            {
              backgroundColor: isPlayingThis ? accent : theme.cardElevated,
              borderColor: isPlayingThis ? accent : theme.border,
            },
          ]}
        >
          {isLoadingThis ? (
            <ActivityIndicator size="small" color={accent} />
          ) : isPlayingThis ? (
            <Pause size={15} color="#141006" fill="#141006" />
          ) : (
            <Play size={15} color={accent} fill={accent} />
          )}
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

export default function QuranScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();

  const { currentReciter, changeReciter } = useReciterStore();
  const {
    lastRead,
    favoriteSurahs,
    toggleFavoriteSurah,
    bookmarks,
  } = useQuranStore();
  const {
    currentSurah,
    isPlaying,
    isLoading: audioLoading,
    playSurah,
    togglePlayPause,
  } = useQuranAudioControls();

  const [activeTab, setActiveTab] = useState<QuranViewTab>('surah');
  const [surahFilter, setSurahFilter] = useState<SurahFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [pageRangeStart, setPageRangeStart] = useState(1);
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [showReciterModal, setShowReciterModal] = useState(false);

  const { data: apiSurahs } = useQuery({
    queryKey: ['surahs-list'],
    queryFn: fetchSurahList,
    staleTime: 1000 * 60 * 60,
  });

  const surahs = useMemo(
    () => (apiSurahs && apiSurahs.length > 0 ? apiSurahs : SURAHS),
    [apiSurahs]
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 260);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const normSearch = useMemo(() => normalizeArabicText(searchQuery), [searchQuery]);
  const debouncedNorm = useMemo(
    () => normalizeArabicText(debouncedQuery),
    [debouncedQuery]
  );

  const { data: verseHits = [], isFetching: searchingVerses } = useQuery({
    queryKey: ['quran-verse-search', debouncedNorm],
    queryFn: () => searchQuranVerses(debouncedQuery, 15),
    enabled: activeTab === 'surah' && debouncedNorm.length >= 3,
    staleTime: 1000 * 60 * 30,
  });

  const filteredSurahs = useMemo(() => {
    const numQ = parseArabicOrLatinNumber(searchQuery);
    const lowerQ = searchQuery.trim().toLowerCase();
    return surahs.filter((s) => {
      if (surahFilter === 'Meccan' && s.revelationType !== 'Meccan') return false;
      if (surahFilter === 'Medinan' && s.revelationType !== 'Medinan') return false;
      if (surahFilter === 'favorites' && !favoriteSurahs.includes(s.number)) return false;

      if (!searchQuery.trim()) return true;
      return (
        normalizeArabicText(s.name).includes(normSearch) ||
        s.englishName.toLowerCase().includes(lowerQ) ||
        s.englishTranslation.toLowerCase().includes(lowerQ) ||
        (numQ !== null && s.number === numQ)
      );
    });
  }, [surahs, surahFilter, favoriteSurahs, searchQuery, normSearch]);

  const filteredJuz = useMemo(() => {
    const numQ = parseArabicOrLatinNumber(searchQuery);
    if (!searchQuery.trim()) return JUZ_STARTS;
    return JUZ_STARTS.filter((j) => {
      const sName = getSurahByNumber(j.startSurah)?.name ?? '';
      return (
        (numQ !== null && j.number === numQ) ||
        (normSearch.length > 0 && normalizeArabicText(sName).includes(normSearch))
      );
    });
  }, [searchQuery, normSearch]);

  const filteredHizb = useMemo(() => {
    const numQ = parseArabicOrLatinNumber(searchQuery);
    if (!searchQuery.trim()) return HIZB_STARTS;
    return HIZB_STARTS.filter((h) => {
      const sName = getSurahByNumber(h.startSurah)?.name ?? '';
      return (
        (numQ !== null && h.number === numQ) ||
        (normSearch.length > 0 && normalizeArabicText(sName).includes(normSearch))
      );
    });
  }, [searchQuery, normSearch]);

  const filteredPages = useMemo(() => {
    const numQ = parseArabicOrLatinNumber(searchQuery);
    if (numQ !== null) {
      return Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1).filter(
        (p) => p === numQ || String(p).startsWith(String(numQ))
      );
    }
    const end = Math.min(TOTAL_PAGES, pageRangeStart + 99);
    return Array.from({ length: end - pageRangeStart + 1 }, (_, i) => pageRangeStart + i);
  }, [searchQuery, pageRangeStart]);

  const openSurahReader = useCallback(
    (surahNumber: number, ayahNumber?: number) => {
      router.push({
        pathname: '/quran-reader',
        params: {
          surah: String(surahNumber),
          ...(ayahNumber ? { ayah: String(ayahNumber) } : {}),
        },
      });
    },
    [router]
  );

  const openPageReader = useCallback(
    (pageNumber: number) => {
      router.push({
        pathname: '/quran-reader',
        params: { page: String(pageNumber) },
      });
    },
    [router]
  );

  const handleToggleSurahPlay = useCallback(
    (surah: SurahMeta) => {
      if (Platform.OS !== 'web') {
        void Haptics.selectionAsync().catch(() => { });
      }
      if (currentSurah?.number === surah.number) {
        void togglePlayPause();
      } else {
        void playSurah(surah, currentReciter);
      }
    },
    [currentSurah?.number, currentReciter, playSurah, togglePlayPause]
  );

  const accent = theme.secondary;
  const ayahsLabel = t('ayahs') || (isArabic ? 'آية' : 'ayahs');

  const renderSurah = useCallback(
    ({ item }: { item: SurahMeta }) => (
      <SurahRowItem
        item={item}
        isCurrent={currentSurah?.number === item.number}
        isPlayingThis={currentSurah?.number === item.number && isPlaying}
        isLoadingThis={currentSurah?.number === item.number && audioLoading}
        isFav={favoriteSurahs.includes(item.number)}
        ayahsLabel={ayahsLabel}
        meccanLabel={t('meccan') || (isArabic ? 'مكية' : 'Meccan')}
        medinanLabel={t('medinan') || (isArabic ? 'مدنية' : 'Medinan')}
        onOpen={openSurahReader}
        onToggleFav={toggleFavoriteSurah}
        onTogglePlay={handleToggleSurahPlay}
      />
    ),
    [currentSurah?.number, isPlaying, audioLoading, favoriteSurahs, ayahsLabel, t, isArabic, openSurahReader, toggleFavoriteSurah, handleToggleSurahPlay]
  );

  const listHeader = (
    <View style={styles.headerSections}>
      {lastRead && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() =>
            lastRead.page
              ? openPageReader(lastRead.page)
              : openSurahReader(lastRead.surahNumber, lastRead.ayahNumber)
          }
          style={[
            styles.resumeCard,
            { backgroundColor: theme.card, borderColor: accent },
          ]}
        >
          <IslamicStarEmblem size={30} color={accent} />
          <View style={styles.resumeText}>
            <Text style={[styles.resumeCap, { color: accent }, androidTextFix]}>
              {t('continueReading') || 'متابعة القراءة'}
            </Text>
            <Text style={[styles.resumeTitle, { color: theme.text }, androidTextFix]}>
              {lastRead.page
                ? `${t('page') || 'صفحة'} ${lastRead.page} · ${lastRead.surahName}`
                : `${lastRead.surahName} · ${t('ayah') || 'آية'} ${lastRead.ayahNumber}`}
            </Text>
          </View>
          <ChevronLeft size={18} color={accent} />
        </TouchableOpacity>
      )}

      {bookmarks.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.bookmarkRow}
        >
          {bookmarks.slice(0, 8).map((b) => (
            <TouchableOpacity
              key={`${b.surahNumber}-${b.ayahNumber}`}
              onPress={() => openSurahReader(b.surahNumber, b.ayahNumber)}
              style={[
                styles.bookmarkChip,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Bookmark size={12} color={accent} fill={accent} />
              <Text style={[styles.bookmarkText, { color: theme.text }, androidTextFix]}>
                {b.surahName} ({toArabicDigits(b.ayahNumber)})
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <View
        style={[
          styles.searchBox,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Search size={16} color={theme.textSecondary} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={
            isArabic
              ? 'ابحث عن سورة، رقم صفحة، أو آية...'
              : 'Search surah, page, or verse...'
          }
          placeholderTextColor={theme.textSecondary}
          style={[styles.searchInput, { color: theme.text }]}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <X size={16} color={theme.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View
        style={[
          styles.tabRow,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        {(
          [
            { id: 'surah', label: t('surahs') || (isArabic ? 'السور' : 'Surahs') },
            { id: 'juz', label: t('juz') || (isArabic ? 'الأجزاء' : 'Juz') },
            { id: 'page', label: t('pages') || (isArabic ? 'الصفحات' : 'Pages') },
            { id: 'hizb', label: t('hizb') || (isArabic ? 'الأحزاب' : 'Hizb') },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={[styles.tabBtn, active && { backgroundColor: theme.buttonBg }]}
            >
              <Text
                style={[
                  styles.tabBtnText,
                  { color: active ? theme.buttonText : theme.textSecondary },
                  androidTextFix,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {activeTab === 'surah' && (
        <View style={styles.filterRow}>
          {(
            [
              { id: 'all', label: t('allAdhkar') || (isArabic ? 'الكل' : 'All') },
              { id: 'Meccan', label: t('meccan') || (isArabic ? 'مكية' : 'Meccan') },
              { id: 'Medinan', label: t('medinan') || (isArabic ? 'مدنية' : 'Medinan') },
              { id: 'favorites', label: t('favorites') || (isArabic ? 'المفضلة' : 'Favorites') },
            ] as const
          ).map((f) => {
            const active = surahFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setSurahFilter(f.id)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? theme.primaryLight : theme.card,
                    borderColor: active ? accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: active ? accent : theme.textSecondary },
                    androidTextFix,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {activeTab === 'surah' && debouncedNorm.length >= 3 && (
        <View
          style={[
            styles.hitsCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.hitsTitle, { color: accent }, androidTextFix]}>
            {searchingVerses
              ? isArabic
                ? 'جارٍ البحث في الآيات...'
                : 'Searching verses...'
              : isArabic
                ? `نتائج الآيات (${verseHits.length})`
                : `Verse Matches (${verseHits.length})`}
          </Text>
          {verseHits.map((hit) => (
            <TouchableOpacity
              key={`${hit.surahNumber}-${hit.numberInSurah}`}
              onPress={() => openSurahReader(hit.surahNumber, hit.numberInSurah)}
              style={[styles.hitRow, { borderBottomColor: theme.border }]}
            >
              <Text style={[styles.hitText, { color: theme.text }, androidTextFix]}>
                {hit.arabicText}
              </Text>
              <Text style={[styles.hitMeta, { color: theme.textSecondary }]}>
                {hit.surahName} · {toArabicDigits(hit.numberInSurah)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  return (
    <ThemedBackground testID="quran-screen">
      <UnifiedHeader
        title={t('quranKareem') || 'القرآن الكريم'}
        subtitle={`${t('reciter') || 'القارئ'}: ${RECITER_NAMES[currentReciter]}`}
        rightAction={
          <TouchableOpacity
            onPress={() => setShowReciterModal(true)}
            style={[
              styles.reciterPill,
              {
                backgroundColor: theme.isGolden
                  ? 'rgba(245, 196, 81, 0.16)'
                  : 'rgba(255, 255, 255, 0.14)',
              },
            ]}
          >
            <Headphones size={16} color={theme.primary} />
          </TouchableOpacity>
        }
      />

      {activeTab === 'surah' ? (
        <FlatList
          data={filteredSurahs}
          keyExtractor={(item) => String(item.number)}
          ListHeaderComponent={listHeader}
          ListFooterComponent={<AdBanner />}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 12) + 100 },
          ]}
          renderItem={renderSurah}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 12) + 100 },
          ]}
        >
          {listHeader}

          {activeTab === 'juz' && (
            <View style={styles.grid2}>
              {filteredJuz.map((j) => {
                const startSurah = getSurahByNumber(j.startSurah);
                return (
                  <TouchableOpacity
                    key={j.number}
                    onPress={() => openSurahReader(j.startSurah, j.startAyah)}
                    style={[
                      styles.gridCard,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.gridTitle, { color: accent }]}>
                      {isArabic ? 'الجزء' : 'Juz'} {toArabicDigits(j.number)}
                    </Text>
                    <Text style={[styles.gridSub, { color: theme.text }, androidTextFix]}>
                      {startSurah?.name} · {t('ayah') || 'آية'} {toArabicDigits(j.startAyah)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {activeTab === 'hizb' && (
            <View style={styles.grid2}>
              {filteredHizb.map((h) => {
                const startSurah = getSurahByNumber(h.startSurah);
                return (
                  <TouchableOpacity
                    key={h.number}
                    onPress={() => openSurahReader(h.startSurah, h.startAyah)}
                    style={[
                      styles.gridCard,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.gridTitle, { color: accent }]}>
                      {isArabic ? 'الحزب' : 'Hizb'} {toArabicDigits(h.number)}
                    </Text>
                    <Text style={[styles.gridSub, { color: theme.text }, androidTextFix]}>
                      {startSurah?.name} · {t('ayah') || 'آية'} {toArabicDigits(h.startAyah)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {activeTab === 'page' && (
            <View style={styles.pageSection}>
              <View style={styles.pageJumpRow}>
                <TextInput
                  value={pageJumpInput}
                  onChangeText={setPageJumpInput}
                  keyboardType="number-pad"
                  placeholder={isArabic ? 'انتقال لصفحة (1-604)...' : 'Jump to page (1-604)...'}
                  placeholderTextColor={theme.textSecondary}
                  style={[
                    styles.pageJumpInput,
                    { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                  ]}
                />
                <TouchableOpacity
                  onPress={() => {
                    const n = parseArabicOrLatinNumber(pageJumpInput);
                    if (n && n >= 1 && n <= TOTAL_PAGES) openPageReader(n);
                  }}
                  style={[styles.jumpBtn, { backgroundColor: theme.buttonBg }]}
                >
                  <BookOpen size={15} color={theme.buttonText} />
                  <Text style={[styles.jumpBtnText, { color: theme.buttonText }]}>
                    {isArabic ? 'فتح' : 'Open'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rangeRow}
              >
                {[1, 101, 201, 301, 401, 501, 601].map((start) => {
                  const selected = pageRangeStart === start;
                  const end = Math.min(TOTAL_PAGES, start + 99);
                  return (
                    <TouchableOpacity
                      key={start}
                      onPress={() => setPageRangeStart(start)}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: selected ? theme.buttonBg : theme.card,
                          borderColor: selected ? accent : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected ? theme.buttonText : theme.text,
                          fontSize: 12,
                          fontWeight: '700',
                        }}
                      >
                        {start}-{end}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.pagesGrid}>
                {filteredPages.map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => openPageReader(p)}
                    style={[
                      styles.pageCell,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.pageNum, { color: theme.text }]}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <AdBanner />
        </ScrollView>
      )}

      <Modal
        visible={showReciterModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReciterModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }, androidTextFix]}>
                {t('selectReciter') || 'اختر القارئ'}
              </Text>
              <TouchableOpacity onPress={() => setShowReciterModal(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={Object.keys(RECITER_NAMES) as ReciterId[]}
              keyExtractor={(id) => id}
              renderItem={({ item: id }) => {
                const selected = currentReciter === id;
                return (
                  <TouchableOpacity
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
                    <Text style={[styles.reciterName, { color: theme.text }, androidTextFix]}>
                      {RECITER_NAMES[id]}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  reciterPill: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 8,
  },
  headerSections: {
    gap: 10,
    marginBottom: 4,
  },
  resumeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
  },
  resumeText: {
    flex: 1,
  },
  resumeCap: {
    fontSize: 11,
    fontWeight: '800',
  },
  resumeTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  bookmarkRow: {
    gap: 8,
  },
  bookmarkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  bookmarkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 8,
  },
  tabRow: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  hitsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  hitsTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  hitRow: {
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  hitText: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'right',
  },
  hitMeta: {
    fontSize: 11,
  },
  surahCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  emblemBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surahNum: {
    fontSize: 12,
    fontWeight: '900',
  },
  surahInfo: {
    flex: 1,
    gap: 2,
  },
  surahArName: {
    fontSize: 16,
    fontWeight: '800',
  },
  surahMeta: {
    fontSize: 11,
  },
  surahActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconTouch: {
    padding: 6,
  },
  playCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridCard: {
    width: '48.7%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  gridTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  gridSub: {
    fontSize: 12,
  },
  pageSection: {
    gap: 10,
  },
  pageJumpRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pageJumpInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  jumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  jumpBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  rangeRow: {
    gap: 8,
  },
  pagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pageCell: {
    width: '18.2%',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  pageNum: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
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
    maxHeight: '70%',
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
  reciterOption: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  reciterName: {
    fontSize: 15,
    fontWeight: '700',
  },
});

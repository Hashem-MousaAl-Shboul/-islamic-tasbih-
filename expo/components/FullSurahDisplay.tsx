import React, { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Bookmark, Check, Copy } from 'lucide-react-native';
import { IslamicStarEmblem } from '@/components/IslamicStarEmblem';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import type { ReaderDisplayMode } from '@/hooks/useQuranStore';
import { useTheme } from '@/theme/ThemeProvider';
import { cleanSurahName, toArabicDigits, type Verse } from '@/utils/quranApi';
import { getSurahByNumber, TOTAL_PAGES } from '@/utils/quranData';
import { androidTextFix } from '@/utils/androidOptimizations';

interface FullSurahDisplayProps {
  surahNumber?: number;
  pageNumber?: number;
  verses?: Verse[];
  fontSize?: number;
  selectedAyah?: number;
  selectedSurah?: number;
  displayMode?: ReaderDisplayMode;
  tafsirMap?: Record<string, string>;
  tafsirLoading?: boolean;
  isBookmarked?: (surahNum: number, ayahNum: number) => boolean;
  onSelectAyah?: (ayahNumber: number, surahNum: number) => void;
  onToggleBookmark?: (verse: Verse) => void;
  onCopyVerse?: (verse: Verse) => void;
  copiedAyahKey?: string | null;
}

export default function FullSurahDisplay({
  surahNumber,
  pageNumber,
  verses: passedVerses,
  fontSize = 24,
  selectedAyah,
  selectedSurah,
  displayMode = 'verses',
  tafsirMap = {},
  tafsirLoading = false,
  isBookmarked,
  onSelectAyah,
  onToggleBookmark,
  onCopyVerse,
  copiedAyahKey,
}: FullSurahDisplayProps) {
  const { t } = useLanguageStore();
  const theme = useTheme();
  const {
    surahText,
    isLoadingText,
    isTextError,
    isTextFetching,
    loadSurahText,
    loadPageText,
    retryText,
  } = useQuranAudio();

  const safePageNumber =
    typeof pageNumber === 'number' && pageNumber >= 1 && pageNumber <= TOTAL_PAGES
      ? pageNumber
      : undefined;
  const isPageMode = safePageNumber !== undefined;
  const safeSurahNumber = Math.min(Math.max(surahNumber ?? 1, 1), 114);

  useEffect(() => {
    if (passedVerses) return;
    if (isPageMode) {
      loadPageText(safePageNumber);
    } else {
      loadSurahText(safeSurahNumber);
    }
  }, [passedVerses, isPageMode, safePageNumber, safeSurahNumber, loadPageText, loadSurahText]);

  const surahMeta = useMemo(
    () => (isPageMode ? null : getSurahByNumber(safeSurahNumber)),
    [isPageMode, safeSurahNumber]
  );

  const verseList = passedVerses ?? surahText?.verses ?? [];

  const surahChangeIndices = useMemo(() => {
    const changed = new Set<number>();
    let prev = 0;
    verseList.forEach((v, i) => {
      if (v.surahNumber !== prev) {
        changed.add(i);
        prev = v.surahNumber;
      }
    });
    return changed;
  }, [verseList]);

  if (!passedVerses && isLoadingText) {
    return (
      <View style={styles.centerContent}>
        <ActivityIndicator size="large" color={theme.secondary} />
        <Text style={[styles.loadingText, { color: theme.textSecondary }, androidTextFix]}>
          {t('loadingVerses')}
        </Text>
      </View>
    );
  }

  if (!passedVerses && (isTextError || surahText === null || !surahText.verses)) {
    return (
      <View style={styles.centerContent}>
        <Text style={[styles.errorText, androidTextFix]}>{t('errorLoadingVerses')}</Text>
        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: theme.buttonBg }]}
          onPress={retryText}
          disabled={isTextFetching}
          activeOpacity={0.8}
        >
          {isTextFetching ? (
            <ActivityIndicator size="small" color={theme.buttonText} />
          ) : (
            <Text style={[styles.retryButtonText, { color: theme.buttonText }, androidTextFix]}>
              {t('retry')}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    );
  }

  const cardBg = theme.card;
  const borderCol = theme.border;
  const accent = theme.secondary;

  return (
    <View style={styles.container}>
      {/* Header Banner */}
      <View
        style={[
          styles.surahBanner,
          { backgroundColor: cardBg, borderColor: borderCol },
        ]}
      >
        <View style={styles.bannerTop}>
          <IslamicStarEmblem size={26} color={accent} />
          <Text style={[styles.surahBannerTitle, { color: theme.text }, androidTextFix]}>
            {isPageMode
              ? `${t('page') || 'صفحة'} ${toArabicDigits(safePageNumber)}`
              : cleanSurahName(surahMeta?.name ?? surahText?.surahName ?? '', safeSurahNumber)}
          </Text>
          <IslamicStarEmblem size={26} color={accent} />
        </View>
        <View style={styles.metaRow}>
          {isPageMode ? (
            <Text style={[styles.metaPillText, { color: theme.textSecondary }]}>
              {safePageNumber} / {TOTAL_PAGES}
            </Text>
          ) : (
            <>
              {surahMeta && (
                <Text style={[styles.metaPillText, { color: theme.textSecondary }]}>
                  {t(surahMeta.revelationType === 'Meccan' ? 'meccan' : 'medinan')}
                </Text>
              )}
              <Text style={[styles.metaPillText, { color: accent }]}>·</Text>
              <Text style={[styles.metaPillText, { color: theme.textSecondary }]}>
                {surahMeta?.numberOfAyahs ?? verseList.length} {t('ayahs') || 'آية'}
              </Text>
            </>
          )}
        </View>
        {!isPageMode && safeSurahNumber !== 1 && safeSurahNumber !== 9 && (
          <Text style={[styles.bismillahText, { color: accent }, androidTextFix]}>
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </Text>
        )}
      </View>

      {displayMode === 'mushaf' ? (
        <View
          style={[
            styles.mushafSheet,
            { backgroundColor: cardBg, borderColor: borderCol },
          ]}
        >
          <Text
            style={[
              styles.mushafText,
              { color: theme.text, fontSize, lineHeight: Math.round(fontSize * 1.95) },
              androidTextFix,
            ]}
          >
            {verseList.map((item) => (
              <Text
                key={`m-${item.surahNumber}-${item.numberInSurah}`}
                onPress={() => onSelectAyah?.(item.numberInSurah, item.surahNumber)}
                style={
                  selectedAyah === item.numberInSurah &&
                  (selectedSurah === undefined || selectedSurah === item.surahNumber)
                    ? { backgroundColor: theme.primaryLight }
                    : undefined
                }
              >
                {item.arabicText}{' '}
                <Text style={[styles.mushafBadge, { color: accent }]}>
                  ﴿{toArabicDigits(item.numberInSurah)}﴾{' '}
                </Text>
              </Text>
            ))}
          </Text>
        </View>
      ) : (
        verseList.map((item, index) => {
          const isSelected =
            selectedAyah === item.numberInSurah &&
            (selectedSurah === undefined || selectedSurah === item.surahNumber);
          const bookmarked = isBookmarked?.(item.surahNumber, item.numberInSurah) ?? false;
          const ayahKey = `${item.surahNumber}-${item.numberInSurah}`;
          const copied = copiedAyahKey === ayahKey;
          const tafsirText = tafsirMap[ayahKey] ?? tafsirMap[String(item.numberInSurah)];

          return (
            <React.Fragment key={`verse-${ayahKey}`}>
              {isPageMode && surahChangeIndices.has(index) && index > 0 && (
                <View style={styles.surahDivider}>
                  <View style={[styles.surahDividerLine, { backgroundColor: borderCol }]} />
                  <View
                    style={[
                      styles.surahDividerPill,
                      { backgroundColor: theme.cardElevated, borderColor: borderCol },
                    ]}
                  >
                    <Text style={[styles.surahDividerText, { color: accent }, androidTextFix]}>
                      {item.surahName}
                    </Text>
                  </View>
                  <View style={[styles.surahDividerLine, { backgroundColor: borderCol }]} />
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => onSelectAyah?.(item.numberInSurah, item.surahNumber)}
                style={[
                  styles.ayahCard,
                  {
                    backgroundColor: isSelected ? theme.primaryLight : cardBg,
                    borderColor: isSelected ? accent : borderCol,
                  },
                ]}
              >
                <View style={styles.ayahTopRow}>
                  <View
                    style={[
                      styles.ayahBadge,
                      {
                        backgroundColor: theme.cardElevated,
                        borderColor: accent,
                      },
                    ]}
                  >
                    <Text style={[styles.ayahBadgeText, { color: accent }]}>
                      {toArabicDigits(item.numberInSurah)}
                    </Text>
                  </View>

                  <View style={styles.ayahActions}>
                    {onToggleBookmark && (
                      <TouchableOpacity
                        onPress={() => onToggleBookmark(item)}
                        style={styles.iconBtn}
                      >
                        <Bookmark
                          size={15}
                          color={bookmarked ? accent : theme.textSecondary}
                          fill={bookmarked ? accent : 'none'}
                        />
                      </TouchableOpacity>
                    )}
                    {onCopyVerse && (
                      <TouchableOpacity
                        onPress={() => onCopyVerse(item)}
                        style={styles.iconBtn}
                      >
                        {copied ? (
                          <Check size={15} color="#C97A1E" />
                        ) : (
                          <Copy size={15} color={theme.textSecondary} />
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <Text
                  style={[
                    styles.ayahArabicText,
                    { color: theme.text, fontSize, lineHeight: Math.round(fontSize * 1.85) },
                    androidTextFix,
                  ]}
                >
                  {item.arabicText}
                </Text>

                {displayMode === 'tafsir' && (
                  <View
                    style={[
                      styles.tafsirBox,
                      { backgroundColor: theme.cardElevated, borderColor: borderCol },
                    ]}
                  >
                    <Text style={[styles.tafsirLabel, { color: accent }, androidTextFix]}>
                      التفسير الميسر
                    </Text>
                    <Text style={[styles.tafsirBody, { color: theme.textSecondary }, androidTextFix]}>
                      {tafsirLoading && !tafsirText
                        ? 'جارٍ تحميل التفسير...'
                        : tafsirText || '—'}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </React.Fragment>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  centerContent: {
    minHeight: 280,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  loadingText: {
    fontSize: 14,
    marginTop: 12,
  },
  errorText: {
    color: '#C0504D',
    fontSize: 15,
    marginBottom: 14,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  surahBanner: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  surahBannerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bismillahText: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  mushafSheet: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  mushafText: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  mushafBadge: {
    fontSize: 18,
    fontWeight: '800',
  },
  surahDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 6,
  },
  surahDividerLine: {
    flex: 1,
    height: 1,
  },
  surahDividerPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  surahDividerText: {
    fontSize: 13,
    fontWeight: '800',
  },
  ayahCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  ayahTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ayahBadge: {
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ayahBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  ayahActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    padding: 6,
  },
  ayahArabicText: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  tafsirBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 4,
  },
  tafsirLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
  tafsirBody: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
  },
});

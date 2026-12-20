import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bed,
  Clock,
  Heart,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Undo2,
  Volume2,
  X,
} from 'lucide-react-native';
import { ADHKAR_LIST, DHIKR_CATEGORIES } from '@/constants/dhikr';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useFavoritesStore } from '@/hooks/useFavoritesStore';
import { useAdhkarCountsStore } from '@/hooks/useAdhkarCountsStore';
import { useTasbihStore } from '@/hooks/useTasbihStore';
import { useTheme } from '@/theme/ThemeProvider';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import AdBanner from '@/components/AdBanner';
import {
  adhkarAudioService,
  type AdhkarAudioState,
} from '@/utils/adhkarAudioService';
import { normalizeArabicText } from '@/utils/quranApi';
import { hapticService } from '@/utils/hapticService';
import { androidTextFix } from '@/utils/androidOptimizations';

type AdhkarItem = (typeof ADHKAR_LIST)[number];

const SEARCH_INDEX = new Map(
  ADHKAR_LIST.map((item) => {
    const cat = DHIKR_CATEGORIES.find((c) => c.id === item.category);
    return [
      item.id,
      {
        normText: normalizeArabicText(item.arabicText),
        normTitle: normalizeArabicText(item.title ?? ''),
        normCat: normalizeArabicText(cat?.nameArabic ?? ''),
        lowerCatId: item.category.toLowerCase(),
        lowerCatName: (cat?.name ?? '').toLowerCase(),
      },
    ];
  })
);

function renderCategoryIcon(iconName: string, color: string, size = 14) {
  switch (iconName) {
    case 'sparkles':
      return <Sparkles size={size} color={color} />;
    case 'star':
      return <Star size={size} color={color} />;
    case 'sun':
      return <Sun size={size} color={color} />;
    case 'moon':
      return <Moon size={size} color={color} />;
    case 'clock':
      return <Clock size={size} color={color} />;
    case 'heart':
      return <Heart size={size} color={color} />;
    case 'bed':
      return <Bed size={size} color={color} />;
    case 'sunrise':
      return <Sunrise size={size} color={color} />;
    default:
      return <Sparkles size={size} color={color} />;
  }
}

interface AdhkarRowCardProps {
  item: AdhkarItem;
  count: number;
  canUndo: boolean;
  isFav: boolean;
  isHighlighted: boolean;
  isPlaying: boolean;
  isAudioLoading: boolean;
  sourceLabel: string;
  isArabic: boolean;
  onIncrement: (item: AdhkarItem) => void;
  onUndo: (id: string) => void;
  onReset: (id: string) => void;
  onToggleFav: (id: string) => void;
  onShare: (item: AdhkarItem) => void;
  onToggleAudio: (item: AdhkarItem) => void;
}

const AdhkarRowCard = memo(function AdhkarRowCard({
  item,
  count,
  canUndo,
  isFav,
  isHighlighted,
  isPlaying,
  isAudioLoading,
  sourceLabel,
  isArabic,
  onIncrement,
  onUndo,
  onReset,
  onToggleFav,
  onShare,
  onToggleAudio,
}: AdhkarRowCardProps) {
  const theme = useTheme();
  const target = Math.max(1, item.repeatCount || 1);
  const completed = count >= target;
  const pct = Math.min(100, Math.round((count / target) * 100));
  const accent = theme.secondary;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => onIncrement(item)}
      style={[
        styles.card,
        {
          backgroundColor: completed
            ? theme.primaryLight
            : isHighlighted
              ? theme.cardElevated
              : theme.card,
          borderColor: completed || isHighlighted ? accent : theme.border,
        },
      ]}
    >
      {/* Top Meta Row */}
      <View style={styles.cardHeader}>
        <View style={styles.titleCluster}>
          {item.title ? (
            <Text style={[styles.cardTitle, { color: accent }, androidTextFix]}>
              {item.title}
            </Text>
          ) : null}
          <Text style={[styles.sourceTag, { color: theme.textSecondary }, androidTextFix]}>
            {sourceLabel}
          </Text>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            onPress={() => onToggleAudio(item)}
            style={[
              styles.smallActionBtn,
              {
                backgroundColor: isPlaying ? accent : theme.cardElevated,
                borderColor: isPlaying ? accent : theme.border,
              },
            ]}
          >
            {isAudioLoading ? (
              <ActivityIndicator size="small" color={isPlaying ? '#141006' : accent} />
            ) : isPlaying ? (
              <Pause size={14} color="#141006" fill="#141006" />
            ) : (
              <Play size={14} color={accent} fill={accent} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onToggleFav(item.id)}
            style={[
              styles.smallActionBtn,
              { backgroundColor: theme.cardElevated, borderColor: theme.border },
            ]}
          >
            <Star
              size={14}
              color={isFav ? '#F5C451' : theme.textSecondary}
              fill={isFav ? '#F5C451' : 'none'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onShare(item)}
            style={[
              styles.smallActionBtn,
              { backgroundColor: theme.cardElevated, borderColor: theme.border },
            ]}
          >
            <Share2 size={14} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Arabic Text */}
      <Text style={[styles.arabicBody, { color: theme.text }, androidTextFix]}>
        {item.arabicText}
      </Text>

      {/* Progress & Counter Footer */}
      <View style={styles.cardFooter}>
        <View style={styles.progressWrap}>
          <View style={[styles.track, { backgroundColor: theme.progressTrack }]}>
            <View
              style={[
                styles.fill,
                { width: `${pct}%`, backgroundColor: completed ? '#10B981' : accent },
              ]}
            />
          </View>
          <Text style={[styles.countLabel, { color: completed ? '#10B981' : theme.text }]}>
            {count} / {target}
          </Text>
        </View>

        <View style={styles.counterTools}>
          {canUndo && count > 0 && (
            <TouchableOpacity
              onPress={() => onUndo(item.id)}
              style={[
                styles.tinyBtn,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              <Undo2 size={13} color={theme.textSecondary} />
            </TouchableOpacity>
          )}
          {count > 0 && (
            <TouchableOpacity
              onPress={() => onReset(item.id)}
              style={[
                styles.tinyBtn,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              <RotateCcw size={13} color={theme.textSecondary} />
            </TouchableOpacity>
          )}
          <View
            style={[
              styles.tapPill,
              { backgroundColor: completed ? '#10B981' : theme.buttonBg },
            ]}
          >
            <Text
              style={[
                styles.tapPillText,
                { color: completed ? '#FFFFFF' : theme.buttonText },
              ]}
            >
              {completed ? (isArabic ? 'مكتمل' : 'Done') : isArabic ? 'سبّح' : 'Count'}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
});

export default function AdhkarScreen() {
  const insets = useSafeAreaInsets();
  const { t, currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();

  const { settings } = useTasbihStore();
  const { favorites, toggleFavorite } = useFavoritesStore();
  const { counts, increment, undo, reset, getCount, canUndo } = useAdhkarCountsStore();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<AdhkarAudioState>(() =>
    adhkarAudioService.getState()
  );

  useEffect(() => {
    const unsub = adhkarAudioService.subscribe(setAudioState);
    return () => {
      unsub();
      adhkarAudioService.stop();
    };
  }, []);

  const filterChips = useMemo(() => {
    const allChip = DHIKR_CATEGORIES[0]!;
    const favChip = {
      id: 'favorites',
      name: 'Favorites',
      nameArabic: t('favorites') || 'المفضلة',
      icon: 'star',
    };
    return [allChip, favChip, ...DHIKR_CATEGORIES.slice(1)];
  }, [t]);

  const normQuery = useMemo(() => normalizeArabicText(searchQuery), [searchQuery]);
  const strippedQuery = useMemo(
    () => normQuery.replace(/^(اذكار|ادعيه|دعاء|ذكر)\s+/u, '').trim(),
    [normQuery]
  );
  const lowerQuery = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

  const matchesSearch = useCallback(
    (item: AdhkarItem) => {
      if (!normQuery && !lowerQuery) return true;
      const idx = SEARCH_INDEX.get(item.id);
      if (!idx) return false;
      return (
        idx.normText.includes(normQuery) ||
        idx.normTitle.includes(normQuery) ||
        idx.normCat.includes(normQuery) ||
        (strippedQuery.length > 0 &&
          (idx.normText.includes(strippedQuery) ||
            idx.normTitle.includes(strippedQuery) ||
            idx.normCat.includes(strippedQuery))) ||
        idx.lowerCatId.includes(lowerQuery) ||
        idx.lowerCatName.includes(lowerQuery)
      );
    },
    [normQuery, strippedQuery, lowerQuery]
  );

  const filteredAdhkar = useMemo(() => {
    let list = ADHKAR_LIST;
    if (selectedCategory === 'favorites') {
      list = list.filter((item) => favorites.has(item.id));
    } else if (selectedCategory !== 'all') {
      list = list.filter((item) => item.category === selectedCategory);
    }
    if (normQuery || lowerQuery) {
      list = list.filter(matchesSearch);
    }
    return list;
  }, [selectedCategory, favorites, normQuery, lowerQuery, matchesSearch]);

  const completedInView = useMemo(
    () =>
      filteredAdhkar.filter(
        (item) => (counts[item.id] ?? 0) >= Math.max(1, item.repeatCount || 1)
      ).length,
    [filteredAdhkar, counts]
  );

  // Instant category auto-switch while typing category query
  useEffect(() => {
    if (!normQuery && !lowerQuery) {
      setHighlightedId(null);
      return;
    }
    const target = strippedQuery || normQuery;
    const catMatch = filterChips.find(
      (c) =>
        normalizeArabicText(c.nameArabic).includes(target) ||
        c.name.toLowerCase() === lowerQuery
    );
    if (catMatch) {
      setSelectedCategory(catMatch.id);
      setHighlightedId(null);
    }
  }, [normQuery, strippedQuery, lowerQuery, filterChips]);

  const handleIncrement = useCallback(
    (item: AdhkarItem) => {
      const target = Math.max(1, item.repeatCount || 1);
      const curr = getCount(item.id);
      if (curr >= target) return;
      if (settings.vibrationEnabled) {
        hapticService.trigger(curr + 1 >= target ? 'complete' : 'tap');
      }
      increment(item.id, target);
    },
    [getCount, increment, settings.vibrationEnabled]
  );

  const handleShare = useCallback(
    async (item: AdhkarItem) => {
      try {
        await Share.share({
          message: `${item.title ? item.title + '\n' : ''}${item.arabicText}`,
        });
      } catch {
        Alert.alert(t('error') || 'خطأ', t('shareFailed') || 'تعذرت المشاركة');
      }
    },
    [t]
  );

  const handleToggleAudio = useCallback(
    (item: AdhkarItem) => {
      if (settings.vibrationEnabled) hapticService.trigger('select');
      adhkarAudioService.togglePlay(item.id, item.arabicText, {
        title: item.title || undefined,
      });
    },
    [settings.vibrationEnabled]
  );

  const getSourceBadge = (id: string) => {
    const kind = adhkarAudioService.getAudioSourceKind(id);
    if (kind === 'sudais_quran') {
      return isArabic ? 'تلاوة السديس' : 'Al-Sudais';
    }
    if (kind === 'hisn_mp3') {
      return isArabic ? 'صوت حصن المسلم' : 'Hisn Audio';
    }
    return isArabic ? 'قراءة صوتية' : 'Arabic Voice';
  };

  return (
    <ThemedBackground testID="adhkar-screen">
      <UnifiedHeader
        title={t('adhkar') || 'الأذكار'}
        subtitle={
          isArabic
            ? `${completedInView} / ${filteredAdhkar.length} مكتمل`
            : `${completedInView} / ${filteredAdhkar.length} completed`
        }
        rightAction={
          audioState.activeId ? (
            <TouchableOpacity
              onPress={() => adhkarAudioService.stop()}
              style={[styles.playingHeaderPill, { backgroundColor: theme.secondary }]}
            >
              <Volume2 size={14} color="#141006" />
              <Text style={styles.playingHeaderText}>
                {isArabic ? 'إيقاف' : 'Stop'}
              </Text>
            </TouchableOpacity>
          ) : null
        }
      />

      {/* Search Bar */}
      <View style={styles.topSection}>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Search size={16} color={theme.textSecondary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={
              isArabic ? 'ابحث في الأذكار والأدعية...' : 'Search adhkar & duas...'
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

        {/* Category Filter Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsStrip}
        >
          {filterChips.map((cat) => {
            const selected = selectedCategory === cat.id;
            const fg = selected ? theme.buttonText : theme.text;
            return (
              <TouchableOpacity
                key={cat.id}
                onPress={() => {
                  if (settings.vibrationEnabled) hapticService.trigger('select');
                  setSelectedCategory(cat.id);
                }}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: selected ? theme.buttonBg : theme.card,
                    borderColor: selected ? theme.secondary : theme.border,
                  },
                ]}
              >
                {renderCategoryIcon(cat.icon, fg, 14)}
                <Text style={[styles.catChipText, { color: fg }, androidTextFix]}>
                  {isArabic ? cat.nameArabic : cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredAdhkar}
        keyExtractor={(item) => item.id}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 12) + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.emptyText, { color: theme.textSecondary }, androidTextFix]}>
              {selectedCategory === 'favorites'
                ? isArabic
                  ? 'لا توجد أذكار مفضلة بعد. اضغط على النجمة لإضافة ذكر.'
                  : 'No favorite adhkar yet. Tap the star icon to save.'
                : isArabic
                  ? 'لا توجد نتائج مطابقة لبحثك'
                  : 'No matching adhkar found'}
            </Text>
          </View>
        }
        ListFooterComponent={<AdBanner />}
        renderItem={({ item }) => (
          <AdhkarRowCard
            item={item}
            count={getCount(item.id)}
            canUndo={canUndo(item.id)}
            isFav={favorites.has(item.id)}
            isHighlighted={highlightedId === item.id}
            isPlaying={audioState.activeId === item.id && audioState.isPlaying}
            isAudioLoading={audioState.activeId === item.id && audioState.isLoading}
            sourceLabel={getSourceBadge(item.id)}
            isArabic={isArabic}
            onIncrement={handleIncrement}
            onUndo={undo}
            onReset={reset}
            onToggleFav={toggleFavorite}
            onShare={handleShare}
            onToggleAudio={handleToggleAudio}
          />
        )}
      />
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  playingHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  playingHeaderText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#141006',
  },
  topSection: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 10,
  },
  searchBar: {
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
    fontWeight: '600',
    paddingVertical: 8,
  },
  chipsStrip: {
    gap: 8,
    paddingBottom: 4,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 10,
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleCluster: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  sourceTag: {
    fontSize: 10,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arabicBody: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 34,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  transBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  progressWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  countLabel: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  counterTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tinyBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  tapPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
});

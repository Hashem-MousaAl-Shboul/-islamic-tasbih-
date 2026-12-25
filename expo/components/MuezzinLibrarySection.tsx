import { memo, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, Heart, Pause, Play, Radio, Search, Square, Volume2, X } from 'lucide-react-native';
import { useAdhanProgress, useAdhanStore } from '@/hooks/useAdhanStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import {
  MUEZZIN_OPTIONS,
  formatAudioClock,
  getMuezzinById,
  type MuezzinCategory,
  type MuezzinId,
} from '@/utils/adhanAudioService';
import { androidTextFix } from '@/utils/androidOptimizations';

type FilterTab = 'all' | 'favorites' | MuezzinCategory;

function LiveClock() {
  const { currentTime, duration } = useAdhanProgress();
  return `${formatAudioClock(currentTime)} / ${duration > 0 ? formatAudioClock(duration) : '--:--'}`;
}

export const MuezzinLibrarySection = memo(function MuezzinLibrarySection() {
  const { currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();
  const {
    settings,
    updateSettings,
    toggleFavoriteMuezzin,
    isAdhanPlaying,
    isAdhanPaused,
    isAdhanLoading,
    playingMuezzinId,
    usedFallbackChime,
    toggleMuezzinPlayback,
    stopAdhan,
  } = useAdhanStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const accentColor = theme.secondary;
  const primaryInk = '#141006';
  const defaultMuezzin = getMuezzinById(settings.muezzinId);
  const activePlayingMuezzin = playingMuezzinId ? getMuezzinById(playingMuezzinId) : null;
  const isAnyTrackLoaded = Boolean(playingMuezzinId || isAdhanLoading);

  const tabs: { id: FilterTab; labelAr: string; labelEn: string }[] = [
    { id: 'all', labelAr: 'الكل', labelEn: 'All' },
    { id: 'favorites', labelAr: 'المفضلة', labelEn: 'Favorites' },
    { id: 'haramain', labelAr: 'الحرمين والأقصى', labelEn: 'Holy Mosques' },
    { id: 'reciters', labelAr: 'أصوات مختارة', labelEn: 'Reciters' },
    { id: 'fajr', labelAr: 'أذان الفجر', labelEn: 'Fajr' },
    { id: 'offline', labelAr: 'بدون نت', labelEn: 'Offline' },
  ];

  const filteredMuezzins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MUEZZIN_OPTIONS.filter((m) => {
      if (activeTab === 'favorites') {
        if (!settings.favoriteMuezzins.includes(m.id)) return false;
      } else if (activeTab !== 'all' && m.category !== activeTab) {
        return false;
      }
      if (!q) return true;
      return (
        m.nameAr.toLowerCase().includes(q) ||
        m.nameEn.toLowerCase().includes(q) ||
        m.originAr.toLowerCase().includes(q) ||
        m.originEn.toLowerCase().includes(q) ||
        m.maqamAr.toLowerCase().includes(q) ||
        m.maqamEn.toLowerCase().includes(q)
      );
    });
  }, [activeTab, searchQuery, settings.favoriteMuezzins]);

  const handleSelectDefault = (id: MuezzinId) => {
    updateSettings({ muezzinId: id });
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
    >
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.headerTitleWrap}>
          <Text style={[styles.sectionTitle, { color: theme.text }, androidTextFix]}>
            {isArabic ? 'مكتبة أصوات المؤذنين' : 'Muezzin Library'}
          </Text>
          <Text
            style={[styles.sectionSub, { color: theme.textSecondary }, androidTextFix]}
            numberOfLines={1}
          >
            {isArabic
              ? `المؤذن الافتراضي: ${defaultMuezzin.nameAr} · ${filteredMuezzins.length} تسجيل`
              : `Default: ${defaultMuezzin.nameEn} · ${filteredMuezzins.length} tracks`}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() =>
            void (isAdhanPlaying || isAdhanPaused
              ? stopAdhan()
              : toggleMuezzinPlayback(settings.muezzinId))
          }
          style={[styles.listenBtn, { backgroundColor: accentColor }]}
        >
          {isAdhanPlaying || isAdhanPaused ? (
            <>
              <Square size={12} color={primaryInk} fill={primaryInk} />
              <Text style={[styles.listenBtnText, { color: primaryInk }]}>
                {isArabic ? 'إيقاف' : 'Stop'}
              </Text>
            </>
          ) : (
            <>
              <Play size={12} color={primaryInk} fill={primaryInk} />
              <Text style={[styles.listenBtnText, { color: primaryInk }]}>
                {isArabic ? 'سماع الأذان' : 'Listen'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Embedded Live Audio Deck */}
      {isAnyTrackLoaded && activePlayingMuezzin && (
        <View
          style={[
            styles.liveDeck,
            { backgroundColor: theme.primaryLight, borderColor: accentColor },
          ]}
        >
          <View style={styles.liveRow}>
            <View
              style={[
                styles.liveIconBox,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              {usedFallbackChime ? (
                <Volume2 size={16} color={accentColor} />
              ) : (
                <Radio size={16} color={accentColor} />
              )}
            </View>
            <View style={styles.liveTextWrap}>
              <Text style={[styles.liveStatus, { color: accentColor }, androidTextFix]}>
                {isAdhanLoading
                  ? isArabic
                    ? 'جاري تحميل الصوت...'
                    : 'Loading audio...'
                  : usedFallbackChime
                    ? isArabic
                      ? 'تشغيل نغمة التنبيه البديلة'
                      : 'Playing offline chime'
                    : isAdhanPlaying
                      ? isArabic
                        ? 'يُرفع الأذان الآن'
                        : 'Playing Adhan'
                      : isArabic
                        ? 'متوقف مؤقتاً'
                        : 'Paused'}
              </Text>
              <Text style={[styles.liveName, { color: theme.text }, androidTextFix]} numberOfLines={1}>
                {isArabic ? activePlayingMuezzin.nameAr : activePlayingMuezzin.nameEn}
              </Text>
              <Text style={[styles.clockText, { color: theme.textSecondary }]}>
                <LiveClock />
              </Text>
            </View>
            <View style={styles.liveControls}>
              <TouchableOpacity
                onPress={() => void toggleMuezzinPlayback(activePlayingMuezzin.id)}
                style={[styles.liveCtrlBtn, { backgroundColor: accentColor }]}
              >
                {isAdhanLoading ? (
                  <ActivityIndicator size="small" color={primaryInk} />
                ) : isAdhanPlaying ? (
                  <Pause size={15} color={primaryInk} fill={primaryInk} />
                ) : (
                  <Play size={15} color={primaryInk} fill={primaryInk} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={stopAdhan}
                style={[
                  styles.liveCtrlBtn,
                  { backgroundColor: theme.cardElevated, borderColor: theme.border, borderWidth: 1 },
                ]}
              >
                <Square size={13} color={theme.text} fill={theme.text} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Search */}
      <View
        style={[
          styles.searchBox,
          { backgroundColor: theme.cardElevated, borderColor: theme.border },
        ]}
      >
        <Search size={15} color={theme.textSecondary} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={
            isArabic
              ? 'ابحث باسم المؤذن أو المسجد أو المقام...'
              : 'Search muezzin, mosque, or style...'
          }
          placeholderTextColor={theme.textSecondary}
          style={[styles.searchInput, { color: theme.text }]}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <X size={15} color={theme.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={[
                styles.filterTab,
                {
                  backgroundColor: active ? accentColor : theme.cardElevated,
                  borderColor: active ? accentColor : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterTabText,
                  { color: active ? primaryInk : theme.textSecondary },
                  androidTextFix,
                ]}
              >
                {isArabic ? tab.labelAr : tab.labelEn}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Track List */}
      <View style={styles.list}>
        {filteredMuezzins.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: theme.cardElevated, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.emptyText, { color: theme.textSecondary }, androidTextFix]}>
              {isArabic ? 'لا توجد نتائج مطابقة للبحث' : 'No matching muezzins found'}
            </Text>
          </View>
        ) : (
          filteredMuezzins.map((item) => {
            const isSelected = settings.muezzinId === item.id;
            const isThisPlaying = playingMuezzinId === item.id && isAdhanPlaying;
            const isThisLoading = playingMuezzinId === item.id && isAdhanLoading;
            const isFav = settings.favoriteMuezzins.includes(item.id);

            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                onPress={() => handleSelectDefault(item.id)}
                style={[
                  styles.trackRow,
                  {
                    backgroundColor: isSelected ? theme.primaryLight : theme.cardElevated,
                    borderColor: isSelected ? accentColor : theme.border,
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={() => void toggleMuezzinPlayback(item.id)}
                  style={[
                    styles.trackPlayBtn,
                    {
                      backgroundColor: isThisPlaying ? accentColor : theme.card,
                      borderColor: isThisPlaying ? accentColor : theme.border,
                    },
                  ]}
                >
                  {isThisLoading ? (
                    <ActivityIndicator size="small" color={accentColor} />
                  ) : isThisPlaying ? (
                    <Pause size={15} color={primaryInk} fill={primaryInk} />
                  ) : (
                    <Play size={15} color={accentColor} fill={accentColor} />
                  )}
                </TouchableOpacity>

                <View style={styles.trackMeta}>
                  <View style={styles.trackTitleRow}>
                    <Text
                      style={[styles.trackName, { color: theme.text }, androidTextFix]}
                      numberOfLines={1}
                    >
                      {isArabic ? item.nameAr : item.nameEn}
                    </Text>
                    {isSelected && (
                      <View style={[styles.selectedBadge, { backgroundColor: accentColor }]}>
                        <Check size={10} color={primaryInk} />
                        <Text style={[styles.selectedBadgeText, { color: primaryInk }]}>
                          {isArabic ? 'افتراضي' : 'Default'}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    style={[styles.trackSub, { color: theme.textSecondary }, androidTextFix]}
                    numberOfLines={1}
                  >
                    {isArabic ? `${item.originAr} · ${item.maqamAr}` : `${item.originEn} · ${item.maqamEn}`}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => toggleFavoriteMuezzin(item.id)}
                  style={styles.favBtn}
                >
                  <Heart
                    size={16}
                    color={isFav ? '#EF4444' : theme.textSecondary}
                    fill={isFav ? '#EF4444' : 'none'}
                  />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitleWrap: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  sectionSub: {
    fontSize: 11,
    marginTop: 2,
  },
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  listenBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  liveDeck: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveTextWrap: {
    flex: 1,
  },
  liveStatus: {
    fontSize: 11,
    fontWeight: '700',
  },
  liveName: {
    fontSize: 13,
    fontWeight: '800',
  },
  clockText: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  liveControls: {
    flexDirection: 'row',
    gap: 6,
  },
  liveCtrlBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 6,
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterTab: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  filterTabText: {
    fontSize: 11,
    fontWeight: '700',
  },
  list: {
    gap: 8,
  },
  emptyBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
  },
  trackPlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackMeta: {
    flex: 1,
    gap: 2,
  },
  trackTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trackName: {
    fontSize: 13,
    fontWeight: '800',
    flexShrink: 1,
  },
  selectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  selectedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  trackSub: {
    fontSize: 11,
  },
  favBtn: {
    padding: 6,
  },
});

export default MuezzinLibrarySection;

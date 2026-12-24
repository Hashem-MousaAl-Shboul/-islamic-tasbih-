import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BookOpen, Check, Plus, Search, Trash2 } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeProvider';
import type { TasbihItem } from '@/hooks/useTasbihStore';
import { androidTextFix } from '@/utils/androidOptimizations';

export interface DhikrPresetInput {
  arabicText: string;
  transliteration: string;
  translation: string;
  targetCount: number;
  color: string;
}

const TARGET_PRESETS = [33, 99, 100, 1000];

export const DHIKR_PRESETS: DhikrPresetInput[] = [
  { arabicText: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', transliteration: 'Subhanallahi wa bihamdihi', translation: 'Glory and praise be to Allah', targetCount: 100, color: '#B95729' },
  { arabicText: 'سُبْحَانَ اللَّهِ الْعَظِيمِ', transliteration: 'Subhanallahi al-Azim', translation: 'Glory be to Allah, the Most Great', targetCount: 100, color: '#2D8B6F' },
  { arabicText: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', transliteration: 'La hawla wa la quwwata illa billah', translation: 'There is no power except with Allah', targetCount: 100, color: '#3777A8' },
  { arabicText: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', transliteration: 'Allahumma salli ala Muhammad', translation: 'O Allah, send blessings upon Muhammad', targetCount: 100, color: '#7656A8' },
  { arabicText: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ', transliteration: 'Astaghfirullaha al-Azim', translation: 'I seek forgiveness from Allah, the Most Great', targetCount: 100, color: '#D4A853' },
  { arabicText: 'يَا ذَا الْجَلَالِ وَالْإِكْرَامِ', transliteration: 'Ya Dhal-Jalali wal-Ikram', translation: 'O Possessor of Majesty and Honor', targetCount: 100, color: '#B85D78' },
  { arabicText: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ', transliteration: 'La ilaha illa anta, subhanaka inni kuntu minaz-zalimin', translation: 'There is no god but You; glory be to You, I was among the wrongdoers', targetCount: 100, color: '#238A86' },
  { arabicText: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ', transliteration: 'Hasbunallahu wa ni’mal-wakeel', translation: 'Allah is sufficient for us, and He is the best Disposer of affairs', targetCount: 100, color: '#B95729' },
  { arabicText: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ', transliteration: 'Allahumma inni as’aluka al-‘afwa wal-‘afiyah', translation: 'O Allah, I ask You for pardon and well-being', targetCount: 100, color: '#2D8B6F' },
  { arabicText: 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ', transliteration: 'Subhanallah, walhamdulillah, wa la ilaha illallah, wallahu akbar', translation: 'Glory be to Allah, praise be to Allah, there is no god but Allah, Allah is the Greatest', targetCount: 100, color: '#3777A8' },
];

type CategoryFilter = 'all' | TasbihItem['category'];

interface TasbihDhikrLibrarySectionProps {
  dhikrList: TasbihItem[];
  activeDhikrId: string;
  isArabic: boolean;
  vibrationEnabled?: boolean;
  onSwitchToDhikr: (id: string) => void;
  onSavePreset: (preset: DhikrPresetInput, activate: boolean) => boolean;
  onUpdateTarget: (id: string, targetCount: number) => void;
  onDeleteSavedDhikr: (id: string) => void;
  onOpenAddCustomModal: () => void;
  onPresetSavedToast?: (msg: string) => void;
}

export const TasbihDhikrLibrarySection = memo(function TasbihDhikrLibrarySection({
  dhikrList,
  activeDhikrId,
  isArabic,
  onSwitchToDhikr,
  onSavePreset,
  onUpdateTarget,
  onDeleteSavedDhikr,
  onOpenAddCustomModal,
}: TasbihDhikrLibrarySectionProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const accent = theme.isGolden ? '#F5C451' : theme.isDarkLike ? '#E5BC66' : '#B84A27';

  const categories: { id: CategoryFilter; labelAr: string; labelEn: string }[] = [
    { id: 'all', labelAr: 'الكل', labelEn: 'All' },
    { id: 'traditional', labelAr: 'تقليدي', labelEn: 'Traditional' },
    { id: 'morning', labelAr: 'صباح', labelEn: 'Morning' },
    { id: 'evening', labelAr: 'مساء', labelEn: 'Evening' },
    { id: 'after-prayer', labelAr: 'بعد الصلاة', labelEn: 'After prayer' },
    { id: 'custom', labelAr: 'مخصص', labelEn: 'Custom' },
  ];

  const filtered = useMemo(() => {
    const q = query.trim();
    return dhikrList.filter((item) => {
      if (filter !== 'all' && item.category !== filter) return false;
      if (!q) return true;
      return (
        item.arabicText.includes(q) ||
        item.transliteration.toLowerCase().includes(q.toLowerCase()) ||
        item.translation.toLowerCase().includes(q.toLowerCase())
      );
    });
  }, [dhikrList, filter, query]);

  const isSaved = (arabicText: string) => dhikrList.some((i) => i.arabicText === arabicText);

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <Text style={[styles.heading, { color: theme.text }, androidTextFix]}>
        {isArabic ? 'مكتبة الأذكار' : 'Dhikr Library'}
      </Text>
      <Text style={[styles.subheading, { color: theme.textSecondary }, androidTextFix]}>
        {isArabic ? 'اختر ذكراً لتبدأ العدّ، أو احفظ أذكاراً جديدة في قائمتك.' : 'Pick a dhikr to start counting, or save new ones to your list.'}
      </Text>

      <View style={[styles.searchBox, { borderColor: theme.border, backgroundColor: theme.cardElevated }]}>
        <Search size={16} color={theme.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={isArabic ? 'ابحث بالعربية أو النطق…' : 'Search in Arabic or transliteration…'}
          placeholderTextColor={theme.textSecondary}
          style={[styles.searchInput, { color: theme.text }, androidTextFix]}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {categories.map((c) => {
          const active = filter === c.id;
          return (
            <Pressable
              key={c.id}
              onPress={() => setFilter(c.id)}
              style={[styles.chip, { borderColor: active ? accent : theme.border, backgroundColor: active ? accent : theme.cardElevated }]}
            >
              <Text style={[styles.chipText, { color: active ? (theme.isDarkLike ? '#0B111E' : '#FFFDF9') : theme.textSecondary }, androidTextFix]}>
                {isArabic ? c.labelAr : c.labelEn}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.sectionRow}>
        <BookOpen size={14} color={accent} />
        <Text style={[styles.sectionTitle, { color: theme.text }, androidTextFix]}>
          {isArabic ? 'أذكاري المحفوظة' : 'My saved adhkar'} ({filtered.length})
        </Text>
      </View>

      {filtered.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textSecondary }, androidTextFix]}>
          {isArabic ? 'لا نتائج مطابقة لبحثك.' : 'No matches for your search.'}
        </Text>
      ) : (
        filtered.map((item) => {
          const selected = item.id === activeDhikrId;
          const isCustom = item.category === 'custom';
          const pct = Math.min(100, Math.round((item.count / Math.max(1, item.targetCount || 1)) * 100));
          return (
            <View
              key={item.id}
              style={[styles.row, { borderColor: selected ? accent : theme.border, backgroundColor: selected ? theme.primaryLight : theme.cardElevated }]}
            >
              <Pressable style={styles.rowMain} onPress={() => onSwitchToDhikr(item.id)}>
                <View style={styles.rowTop}>
                  <Text numberOfLines={1} style={[styles.rowAr, { color: selected ? accent : theme.text }, androidTextFix]}>
                    {item.arabicText}
                  </Text>
                  <Text style={[styles.rowCount, { color: selected ? accent : theme.textSecondary }]}>
                    {item.count}/{item.targetCount}
                  </Text>
                </View>
                {!!item.transliteration && (
                  <Text numberOfLines={1} style={[styles.rowSub, { color: theme.textSecondary }]}>{item.transliteration}</Text>
                )}
                <View style={[styles.progressTrack, { backgroundColor: theme.progressTrack }]}>
                  <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: selected ? accent : theme.textSecondary }]} />
                </View>
                {selected && (
                  <View style={styles.targetRow}>
                    {TARGET_PRESETS.map((p) => {
                      const active = item.targetCount === p;
                      return (
                        <Pressable
                          key={p}
                          onPress={() => onUpdateTarget(item.id, p)}
                          style={[styles.targetChip, { borderColor: active ? accent : theme.border, backgroundColor: active ? accent : 'transparent' }]}
                        >
                          <Text style={[styles.targetChipText, { color: active ? (theme.isDarkLike ? '#0B111E' : '#FFFDF9') : theme.textSecondary }]}>{p}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </Pressable>
              {isCustom && dhikrList.length > 1 && (
                <Pressable onPress={() => onDeleteSavedDhikr(item.id)} style={styles.deleteBtn} accessibilityLabel={isArabic ? 'حذف الذكر' : 'Delete dhikr'}>
                  <Trash2 size={16} color={theme.textSecondary} />
                </Pressable>
              )}
              {selected && <Check size={16} color={accent} />}
            </View>
          );
        })
      )}

      <Pressable onPress={onOpenAddCustomModal} style={[styles.addCustomBtn, { borderColor: accent }]}>
        <Plus size={16} color={accent} />
        <Text style={[styles.addCustomText, { color: accent }, androidTextFix]}>
          {isArabic ? 'إضافة ذكر مخصص' : 'Add a custom dhikr'}
        </Text>
      </Pressable>

      <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 18 }, androidTextFix]}>
        {isArabic ? 'أذكار مقترحة للحفظ' : 'Suggested adhkar to save'}
      </Text>
      {DHIKR_PRESETS.map((preset) => {
        const saved = isSaved(preset.arabicText);
        return (
          <View key={preset.arabicText} style={[styles.row, { borderColor: theme.border, backgroundColor: theme.cardElevated }]}>
            <View style={styles.rowMain}>
              <Text numberOfLines={1} style={[styles.rowAr, { color: theme.text }, androidTextFix]}>{preset.arabicText}</Text>
              <Text numberOfLines={1} style={[styles.rowSub, { color: theme.textSecondary }]}>{preset.transliteration} · {preset.targetCount}</Text>
            </View>
            <Pressable
              onPress={() => { onSavePreset(preset, true); }}
              style={[styles.saveBtn, { backgroundColor: saved ? theme.primaryLight : accent }]}
              accessibilityLabel={saved ? (isArabic ? 'مفعّل' : 'Active') : (isArabic ? 'حفظ وتفعيل' : 'Save and activate')}
            >
              {saved ? <Check size={13} color={accent} /> : <Plus size={13} color={theme.isDarkLike ? '#0B111E' : '#FFFDF9'} />}
              <Text style={[styles.saveBtnText, { color: saved ? accent : theme.isDarkLike ? '#0B111E' : '#FFFDF9' }, androidTextFix]}>
                {saved ? (isArabic ? 'محفوظ' : 'Saved') : isArabic ? 'حفظ' : 'Save'}
              </Text>
            </Pressable>
          </View>
        );
      })}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24 },
  heading: { fontSize: 20, fontWeight: '800' },
  subheading: { fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, marginTop: 14 },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 14 },
  chipsRow: { gap: 8, paddingVertical: 12 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  chipText: { fontSize: 12, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, marginBottom: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '800' },
  empty: { fontSize: 13, paddingVertical: 16, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 8 },
  rowMain: { flex: 1, gap: 3 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowAr: { fontSize: 15, fontWeight: '800', flex: 1 },
  rowCount: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  rowSub: { fontSize: 11.5 },
  progressTrack: { height: 3, borderRadius: 2, overflow: 'hidden', marginTop: 4 },
  progressFill: { height: '100%', borderRadius: 2 },
  targetRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  targetChip: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 4 },
  targetChipText: { fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  deleteBtn: { padding: 6 },
  addCustomBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 16, paddingVertical: 13, marginTop: 4 },
  addCustomText: { fontSize: 13, fontWeight: '800' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  saveBtnText: { fontSize: 11, fontWeight: '800' },
});

export default TasbihDhikrLibrarySection;

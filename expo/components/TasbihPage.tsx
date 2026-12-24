import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart3, BookOpen, Plus, Trash2, Trophy, Volume2, VolumeX, X } from 'lucide-react-native';
import { TasbihSceneCanvas } from '@/components/TasbihSceneCanvas';
import { TasbihDhikrLibrarySection, type DhikrPresetInput } from '@/components/TasbihDhikrLibrarySection';
import { TasbihLeaderboardModal } from '@/components/TasbihLeaderboardModal';
import { TasbihFocusAudioBar } from '@/components/TasbihFocusAudioBar';
import AdBanner from '@/components/AdBanner';
import { useTasbihStore } from '@/hooks/useTasbihStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { hapticService } from '@/utils/hapticService';
import { soundService } from '@/utils/soundService';
import { androidTextFix } from '@/utils/androidOptimizations';
import type { HexColor } from '@/types';

interface TasbihPageProps {
  onOpenStatistics: () => void;
}

const PRESET_COLORS: HexColor[] = ['#B95729', '#2D8B6F', '#3777A8', '#7656A8', '#D4A853', '#B85D78'];
const TARGET_PRESETS = [33, 99, 100, 1000];

export const TasbihPage = memo(function TasbihPage({ onOpenStatistics }: TasbihPageProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, currentLanguage } = useLanguageStore();
  const theme = useTheme();

  const {
    tasbihItems,
    settings,
    stats,
    isLoading,
    updateTasbihCount,
    updateTasbihTarget,
    resetTasbih,
    addCustomTasbih,
    deleteTasbih,
    setSelectedItem,
    updateSettings,
    getSelectedItem,
    getStreak,
  } = useTasbihStore();

  const [activeSection, setActiveSection] = useState<'counter' | 'library'>('counter');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [arabicText, setArabicText] = useState('');
  const [transliteration, setTransliteration] = useState('');
  const [translation, setTranslation] = useState('');
  const [targetCount, setTargetCount] = useState(100);
  const [selectedColor, setSelectedColor] = useState<HexColor>('#B95729');

  useEffect(() => {
    soundService.initialize().catch(() => {});
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const dhikrList = useMemo(() => tasbihItems.filter((i) => !i.isDeleted), [tasbihItems]);
  const activeDhikr = useMemo(() => getSelectedItem() ?? dhikrList[0], [getSelectedItem, dhikrList]);
  const streak = getStreak();

  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const isGolden = theme.isGolden;
  const isDark = theme.mode === 'dark';
  const accentColor = isGolden ? '#F5C451' : isDark ? '#E5BC66' : '#B84A27';
  const inkColor = isGolden ? '#FFF8E5' : isDark ? '#F8FAFC' : '#28130B';
  const mutedInk = isGolden ? '#CBB888' : isDark ? '#9FB0C8' : '#583320';
  const isWide = width >= 1024;

  const headerBg = isGolden ? 'rgba(20,16,8,0.62)' : isDark ? 'rgba(18,26,44,0.62)' : 'rgba(255,251,242,0.72)';
  const headerBorder = isGolden ? 'rgba(245,196,81,0.28)' : isDark ? 'rgba(229,188,102,0.22)' : 'rgba(92,50,28,0.24)';
  const activeSegBg = isGolden || isDark ? accentColor : '#32150A';
  const activeSegText = isGolden || isDark ? '#0B111E' : '#FFFBF4';

  const selectDhikr = useCallback((id: string, silent = false) => {
    if (!silent && settings.vibrationEnabled && activeDhikr && activeDhikr.id !== id) {
      hapticService.trigger('select');
    }
    setSelectedItem(id);
  }, [settings.vibrationEnabled, activeDhikr, setSelectedItem]);

  const handleTap = useCallback(() => {
    if (!activeDhikr) return;
    const nextCount = activeDhikr.count + 1;
    const hitTarget = nextCount === activeDhikr.targetCount;
    const hitMilestone = !hitTarget && nextCount > 0 && nextCount % 33 === 0;

    if (settings.vibrationEnabled) {
      if (hitTarget) hapticService.trigger('complete');
      else if (settings.hapticPerCountEnabled ?? true) {
        const interval = Math.max(1, settings.hapticCountInterval ?? 1);
        if (interval === 1) hapticService.trigger(hitMilestone ? 'milestone' : 'tap');
        else if (nextCount % interval === 0 || hitMilestone) hapticService.trigger('milestone');
      }
    }
    if (settings.soundEnabled) {
      if (hitTarget && settings.completionSound) soundService.playCompletionSync();
      else soundService.playClickSync();
    }
    updateTasbihCount(activeDhikr.id, true);
    if (hitTarget) {
      showToast(`تقبل الله منا ومنكم · ${activeDhikr.arabicText}`);
    }
  }, [activeDhikr, settings.vibrationEnabled, settings.hapticPerCountEnabled, settings.hapticCountInterval, settings.soundEnabled, settings.completionSound, updateTasbihCount, showToast]);

  const handleDecrement = useCallback(() => {
    if (!activeDhikr || activeDhikr.count <= 0) return;
    if (settings.vibrationEnabled) hapticService.trigger('undo');
    if (settings.soundEnabled) soundService.playClickSync();
    updateTasbihCount(activeDhikr.id, false);
  }, [activeDhikr, settings.vibrationEnabled, settings.soundEnabled, updateTasbihCount]);

  const handleReset = useCallback(() => {
    if (!activeDhikr || activeDhikr.count === 0) return;
    if (settings.vibrationEnabled) hapticService.trigger('select');
    Alert.alert(
      t('resetCounter') || 'تصفير العداد',
      t('resetCounterConfirm', { dhikr: activeDhikr.arabicText }) || 'هل تريد تصفير عداد هذا الذكر؟',
      [
        { text: t('cancel') || 'إلغاء', style: 'cancel' },
        {
          text: t('reset') || 'تصفير',
          style: 'destructive',
          onPress: () => resetTasbih(activeDhikr.id),
        },
      ]
    );
  }, [activeDhikr, resetTasbih, settings.vibrationEnabled, t]);

  const handleAddSubmit = useCallback(() => {
    const cleaned = arabicText.trim();
    if (!cleaned) {
      Alert.alert(t('error') || 'تنبيه', t('pleaseEnterArabicText') || 'يرجى إدخال نص الذكر');
      return;
    }
    addCustomTasbih({
      arabicText: cleaned,
      transliteration: transliteration.trim() || cleaned,
      translation: translation.trim(),
      targetCount: Math.max(1, targetCount || 100),
      color: selectedColor,
      category: 'custom',
    });
    setArabicText('');
    setTransliteration('');
    setTranslation('');
    setTargetCount(100);
    setShowAddModal(false);
    showToast(t('success') || 'تمت إضافة الذكر بنجاح');
  }, [arabicText, transliteration, translation, targetCount, selectedColor, addCustomTasbih, showToast, t]);

  const handleSavePreset = useCallback((preset: DhikrPresetInput, activate: boolean): boolean => {
    const existing = dhikrList.find((i) => i.arabicText === preset.arabicText);
    if (existing) {
      if (activate) {
        selectDhikr(existing.id, true);
        setActiveSection('counter');
      }
      showToast(isArabic ? 'هذا الذكر محفوظ مسبقاً في قائمتك' : 'This dhikr is already in your list');
      return false;
    }
    const id = addCustomTasbih({
      arabicText: preset.arabicText,
      transliteration: preset.transliteration,
      translation: preset.translation,
      targetCount: preset.targetCount,
      color: preset.color as HexColor,
      category: 'custom',
    });
    if (activate) {
      setSelectedItem(id);
      setActiveSection('counter');
    }
    showToast(isArabic ? 'تم حفظ الذكر بنجاح' : 'Dhikr saved');
    return true;
  }, [dhikrList, addCustomTasbih, setSelectedItem, selectDhikr, showToast, isArabic]);

  const handleDelete = useCallback((id: string) => {
    if (dhikrList.length <= 1) return;
    deleteTasbih(id);
    showToast(isArabic ? 'تمت إزالة الذكر من المحفوظات' : 'Removed from saved presets');
  }, [dhikrList.length, deleteTasbih, showToast, isArabic]);

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.secondary} />
      </View>
    );
  }

  const ribbon = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ribbonRow} style={styles.ribbon}>
      {dhikrList.map((item) => {
        const selected = activeDhikr?.id === item.id;
        const isCustom = item.category === 'custom';
        return (
          <View key={item.id} style={styles.ribbonItem}>
            <Pressable
              onPress={() => selectDhikr(item.id)}
              style={styles.ribbonBtn}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.ribbonText, { color: selected ? inkColor : mutedInk, opacity: selected ? 1 : 0.78 }, androidTextFix]}>
                {item.arabicText}
              </Text>
              {selected && <View style={[styles.ribbonUnderline, { backgroundColor: accentColor }]} />}
            </Pressable>
            {isCustom && selected && dhikrList.length > 1 && (
              <Pressable onPress={() => handleDelete(item.id)} style={styles.ribbonDelete} accessibilityLabel={t('delete') || 'حذف الذكر'}>
                <Trash2 size={13} color={mutedInk} />
              </Pressable>
            )}
          </View>
        );
      })}
    </ScrollView>
  );

  const sideRail = isWide && activeSection === 'counter' && (
    <View style={styles.railWrap} pointerEvents="box-none">
      <View style={[styles.rail, { backgroundColor: headerBg, borderColor: headerBorder }]}>
        <View style={[styles.railHeader, { borderBottomColor: headerBorder }]}>
          <Text style={[styles.railTitle, { color: inkColor }, androidTextFix]}>{isArabic ? 'الأذكار النشطة' : 'Active Adhkar'}</Text>
          <Pressable onPress={() => setActiveSection('library')}>
            <Text style={[styles.railBrowse, { color: accentColor }, androidTextFix]}>{isArabic ? 'تصفح المكتبة' : 'Browse Library'}</Text>
          </Pressable>
        </View>
        <ScrollView style={styles.railList}>
          {dhikrList.map((item) => {
            const selected = activeDhikr?.id === item.id;
            const isCustom = item.category === 'custom';
            const pct = Math.min(100, Math.round((item.count / Math.max(1, item.targetCount || 1)) * 100));
            return (
              <Pressable
                key={item.id}
                onPress={() => selectDhikr(item.id)}
                style={[styles.railItem, { backgroundColor: selected ? (isGolden ? 'rgba(245,196,81,0.14)' : isDark ? 'rgba(229,188,102,0.14)' : 'rgba(184,74,39,0.1)') : 'transparent' }]}
              >
                <View style={styles.railItemTop}>
                  <Text numberOfLines={1} style={[styles.railItemAr, { color: selected ? accentColor : inkColor }, androidTextFix]}>{item.arabicText}</Text>
                  <Text style={[styles.railItemCount, { color: selected ? accentColor : mutedInk }]}>{item.count}/{item.targetCount}</Text>
                  {isCustom && dhikrList.length > 1 && (
                    <Pressable onPress={() => handleDelete(item.id)} hitSlop={6} accessibilityLabel={t('delete') || 'حذف الذكر'}>
                      <Trash2 size={13} color={mutedInk} />
                    </Pressable>
                  )}
                </View>
                {!!item.transliteration && (
                  <Text numberOfLines={1} style={[styles.railItemSub, { color: mutedInk }]}>{item.transliteration}</Text>
                )}
                <View style={styles.railTrack}>
                  <View style={[styles.railFill, { width: `${pct}%`, backgroundColor: selected ? accentColor : mutedInk }]} />
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );

  return (
    <View style={styles.screen} testID="tasbih-screen">
      {/* Minimal Floating Top Bar */}
      <View style={[styles.header, { paddingTop: insets.top + 6, backgroundColor: headerBg, borderBottomColor: headerBorder }]}>
        <View style={[styles.segmented, { borderColor: headerBorder, backgroundColor: headerBg }]}>
          <Pressable
            onPress={() => { if (settings.vibrationEnabled && activeSection !== 'counter') hapticService.trigger('select'); setActiveSection('counter'); }}
            style={[styles.segBtn, activeSection === 'counter' && { backgroundColor: activeSegBg }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSection === 'counter' }}
          >
            <Text style={[styles.segText, { color: activeSection === 'counter' ? activeSegText : inkColor }, androidTextFix]}>{isArabic ? 'المسبحة' : 'Counter'}</Text>
          </Pressable>
          <Pressable
            onPress={() => { if (settings.vibrationEnabled && activeSection !== 'library') hapticService.trigger('select'); setActiveSection('library'); }}
            style={[styles.segBtn, styles.segBtnIcon, activeSection === 'library' && { backgroundColor: activeSegBg }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSection === 'library' }}
          >
            <BookOpen size={12} color={activeSection === 'library' ? activeSegText : inkColor} />
            <Text style={[styles.segText, { color: activeSection === 'library' ? activeSegText : inkColor }, androidTextFix]}>{isArabic ? 'المكتبة' : 'Library'}</Text>
          </Pressable>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              const next = !settings.soundEnabled;
              updateSettings({ soundEnabled: next });
              if (next && settings.vibrationEnabled) hapticService.trigger('tap');
            }}
            style={[styles.iconBtn, { borderColor: headerBorder, backgroundColor: headerBg, opacity: settings.soundEnabled ? 1 : 0.65 }]}
            accessibilityLabel={t('sound') || (isArabic ? 'الصوت' : 'Sound')}
          >
            {settings.soundEnabled ? <Volume2 size={15} color={inkColor} /> : <VolumeX size={15} color={inkColor} />}
          </Pressable>
          <Pressable onPress={onOpenStatistics} style={[styles.iconBtn, { borderColor: headerBorder, backgroundColor: headerBg }]} accessibilityLabel={t('statistics') || 'الإحصائيات'}>
            <BarChart3 size={15} color={inkColor} />
          </Pressable>
          <Pressable
            onPress={() => { if (settings.vibrationEnabled) hapticService.trigger('select'); setShowLeaderboardModal(true); }}
            style={[styles.iconBtn, { borderColor: headerBorder, backgroundColor: headerBg }]}
            accessibilityLabel={isArabic ? 'لوحة المتصدرين' : 'Leaderboard'}
          >
            <Trophy size={14} color={inkColor} />
          </Pressable>
          <Pressable
            onPress={() => { if (settings.vibrationEnabled) hapticService.trigger('select'); setShowAddModal(true); }}
            style={[styles.addBtn, { backgroundColor: accentColor }]}
            accessibilityLabel={t('addNewTasbih') || 'إضافة تسبيح جديد'}
          >
            <Plus size={16} color={isGolden || isDark ? '#0B111E' : '#FFFDF9'} strokeWidth={2.5} />
            {width >= 380 && <Text style={[styles.addBtnText, { color: isGolden || isDark ? '#0B111E' : '#FFFDF9' }, androidTextFix]}>{isArabic ? 'إضافة ذكر' : 'Add Dhikr'}</Text>}
          </Pressable>
        </View>
      </View>

      {activeSection === 'library' ? (
        <View style={[styles.libraryWrap, { backgroundColor: theme.background }]}>
          {activeDhikr && (
            <TasbihDhikrLibrarySection
              dhikrList={dhikrList}
              activeDhikrId={activeDhikr.id}
              isArabic={isArabic}
              vibrationEnabled={settings.vibrationEnabled}
              onSwitchToDhikr={(id) => { selectDhikr(id); setActiveSection('counter'); }}
              onSavePreset={handleSavePreset}
              onUpdateTarget={(id, nextTarget) => updateTasbihTarget(id, nextTarget, false)}
              onDeleteSavedDhikr={handleDelete}
              onOpenAddCustomModal={() => setShowAddModal(true)}
              onPresetSavedToast={(msg) => showToast(msg)}
            />
          )}
        </View>
      ) : (
        <View style={styles.counterWrap}>
          {!isWide && ribbon}
          <View style={styles.stage}>
            {activeDhikr ? (
              <TasbihSceneCanvas
                dhikr={activeDhikr}
                onTap={handleTap}
                onSelectTargetCount={(preset) => updateTasbihTarget(activeDhikr.id, preset, true)}
                showTransliteration={settings.showTransliteration}
                showTranslation={settings.showTranslation}
                isArabic={isArabic}
                hasSideRail={isWide}
                bottomInset={Math.max(insets.bottom, 10) + 76}
                vibrationEnabled={settings.vibrationEnabled}
                onToggleVibration={() => {
                  const next = !settings.vibrationEnabled;
                  updateSettings({ vibrationEnabled: next });
                  if (next) hapticService.trigger('tap');
                  else hapticService.cancel();
                }}
                onDecrement={handleDecrement}
                onReset={handleReset}
              />
            ) : (
              <View style={styles.center}>
                <Text style={[styles.emptyText, { color: inkColor }, androidTextFix]}>{t('noTasbihAvailable') || 'لا يوجد أذكار متاحة'}</Text>
              </View>
            )}
            {sideRail}
          </View>
          {activeDhikr && (
            <TasbihFocusAudioBar
              activeDhikrAr={activeDhikr.arabicText}
              activeDhikrEn={activeDhikr.transliteration}
              isArabic={isArabic}
              vibrationEnabled={settings.vibrationEnabled}
            />
          )}
        </View>
      )}

      <View style={styles.adSlot}>
        <AdBanner />
      </View>

      {toast && (
        <View style={[styles.toast, { backgroundColor: isGolden ? 'rgba(26,22,12,0.92)' : isDark ? 'rgba(18,26,44,0.92)' : 'rgba(40,19,11,0.9)' }]}>
          <Text style={styles.toastText} numberOfLines={2}>{toast}</Text>
        </View>
      )}

      {/* Add Custom Dhikr Modal */}
      <Modal visible={showAddModal} transparent animationType="slide" onRequestClose={() => setShowAddModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setShowAddModal(false)} accessibilityLabel={t('cancel') || 'إغلاق'} />
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + 18 }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }, androidTextFix]}>{t('addNewTasbih') || 'إضافة تسبيح جديد'}</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)} style={styles.closeBtn}>
                <X size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.formBody}>
                <Label text={t('arabicText') || 'النص العربي *'} color={theme.textSecondary} />
                <TextInput value={arabicText} onChangeText={setArabicText} placeholder={t('arabicTextPlaceholder') || 'مثال: سبحان الله وبحمده'} placeholderTextColor={theme.textSecondary} style={[styles.textInput, { borderColor: theme.border, color: theme.text }, androidTextFix]} />

                <Label text={t('transliteration') || 'النطق بالحروف اللاتينية (اختياري)'} color={theme.textSecondary} />
                <TextInput value={transliteration} onChangeText={setTransliteration} placeholder={t('transliterationPlaceholder') || 'Subhanallahi wa bihamdihi'} placeholderTextColor={theme.textSecondary} style={[styles.textInput, { borderColor: theme.border, color: theme.text }]} />

                <Label text={t('translation') || 'المعنى أو الترجمة (اختياري)'} color={theme.textSecondary} />
                <TextInput value={translation} onChangeText={setTranslation} placeholder="Glory and praise be to Allah" placeholderTextColor={theme.textSecondary} style={[styles.textInput, { borderColor: theme.border, color: theme.text }]} />

                <Label text={t('targetCount') || 'العدد المستهدف'} color={theme.textSecondary} />
                <View style={styles.presetRow}>
                  {TARGET_PRESETS.map((preset) => {
                    const selected = targetCount === preset;
                    return (
                      <TouchableOpacity
                        key={preset}
                        onPress={() => { setTargetCount(preset); if (settings.vibrationEnabled) hapticService.trigger('select'); }}
                        style={[styles.presetChip, { borderColor: selected ? theme.accent.start : theme.border, backgroundColor: selected ? theme.accent.start : 'transparent' }]}
                      >
                        <Text style={[styles.presetText, { color: selected ? '#FFFDF9' : theme.text }]}>{preset}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  value={String(targetCount)}
                  onChangeText={(v) => setTargetCount(Number(v.replace(/[^0-9]/g, '')) || 100)}
                  keyboardType="number-pad"
                  placeholder="100"
                  placeholderTextColor={theme.textSecondary}
                  style={[styles.textInput, { borderColor: theme.border, color: theme.text }]}
                />

                <Label text={t('color') || 'اللون'} color={theme.textSecondary} />
                <View style={styles.colorRow}>
                  {PRESET_COLORS.map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => { setSelectedColor(c); if (settings.vibrationEnabled) hapticService.trigger('select'); }}
                      style={[styles.colorDot, { backgroundColor: c }, selectedColor === c && { borderColor: theme.accent.start, borderWidth: 3, transform: [{ scale: 1.1 }] }]}
                      accessibilityLabel={c}
                    />
                  ))}
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity onPress={() => setShowAddModal(false)} style={[styles.footerBtn, { borderColor: theme.border, borderWidth: 1 }]}>
                <Text style={[styles.footerBtnText, { color: theme.text }, androidTextFix]}>{t('cancel') || 'إلغاء'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAddSubmit} style={[styles.footerBtn, { backgroundColor: theme.buttonBg }]}>
                <Text style={[styles.footerBtnText, { color: theme.buttonText }, androidTextFix]}>{t('save') || 'حفظ'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <TasbihLeaderboardModal
        visible={showLeaderboardModal}
        onClose={() => setShowLeaderboardModal(false)}
        localTotalCount={stats.totalCount}
        localTodayCount={stats.todayCount}
        localStreak={streak}
      />
    </View>
  );
});

function Label({ text, color }: { text: string; color: string }) {
  return <Text style={[styles.inputLabel, { color }, androidTextFix]}>{text}</Text>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    zIndex: 20,
  },
  segmented: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 2, borderRadius: 12, borderWidth: 1 },
  segBtn: { minHeight: 30, paddingHorizontal: 12, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segBtnIcon: { flexDirection: 'row', gap: 4 },
  segText: { fontSize: 11.5, fontWeight: '800' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: { width: 32, height: 32, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  addBtn: { height: 32, paddingHorizontal: 10, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  addBtnText: { fontSize: 11.5, fontWeight: '800' },
  libraryWrap: { flex: 1 },
  counterWrap: { flex: 1, minHeight: 0 },
  ribbon: { flexGrow: 0 },
  ribbonRow: { alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8 },
  ribbonItem: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ribbonBtn: { paddingVertical: 6 },
  ribbonText: { fontSize: 13, fontWeight: '800' },
  ribbonUnderline: { height: 2, borderRadius: 1, marginTop: 2 },
  ribbonDelete: { padding: 6 },
  stage: { flex: 1, minHeight: 0, position: 'relative' },
  railWrap: { position: 'absolute', top: 0, bottom: 0, right: 24, width: 340, justifyContent: 'center', zIndex: 20 },
  rail: { borderWidth: 1, borderRadius: 18, overflow: 'hidden', maxHeight: '86%' },
  railHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1 },
  railTitle: { fontSize: 13, fontWeight: '800' },
  railBrowse: { fontSize: 12, fontWeight: '800' },
  railList: { flexGrow: 0 },
  railItem: { paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
  railItemTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  railItemAr: { fontSize: 13.5, fontWeight: '800', flex: 1 },
  railItemCount: { fontSize: 11.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  railItemSub: { fontSize: 11.5 },
  railTrack: { height: 2, borderRadius: 1, backgroundColor: 'rgba(128,128,128,0.25)', overflow: 'hidden', marginTop: 2 },
  railFill: { height: '100%' },
  adSlot: { alignItems: 'center' },
  toast: { position: 'absolute', left: 24, right: 24, bottom: 96, alignItems: 'center', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, zIndex: 60 },
  toastText: { color: '#FFF8E5', fontSize: 13.5, fontWeight: '800', textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalDismiss: { flex: 1 },
  modalCard: { borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, padding: 18, gap: 14, maxHeight: '88%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  closeBtn: { padding: 6 },
  formBody: { gap: 9 },
  inputLabel: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  textInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetChip: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  presetText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  colorRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  colorDot: { width: 30, height: 30, borderRadius: 15 },
  modalFooter: { flexDirection: 'row', gap: 10, marginTop: 4 },
  footerBtn: { flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center' },
  footerBtnText: { fontSize: 14, fontWeight: '800' },
});

export default TasbihPage;

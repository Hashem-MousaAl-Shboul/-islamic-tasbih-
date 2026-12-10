import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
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
import {
  BarChart3,
  Check,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react-native';
import { useTasbihStore, type TasbihItem } from '@/hooks/useTasbihStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { ThemedBackground } from '@/components/ThemedBackground';
import { TasbihSceneCanvas } from '@/components/TasbihSceneCanvas';
import { TasbihCovenantCard } from '@/components/TasbihCovenantCard';
import { TasbihFocusAudioBar } from '@/components/TasbihFocusAudioBar';
import { TasbihLeaderboardModal } from '@/components/TasbihLeaderboardModal';
import AdBanner from '@/components/AdBanner';
import { hapticService } from '@/utils/hapticService';
import { soundService } from '@/utils/soundService';
import { androidTextFix } from '@/utils/androidOptimizations';

const PRESET_COLORS = [
  '#2D8B6F',
  '#3777A8',
  '#7656A8',
  '#D4A853',
  '#238A86',
  '#B85D78',
] as const;

const TARGET_PRESETS = [33, 99, 100, 1000];

export default function TasbihScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();
  const isGolden = theme.isGolden;
  const isDark = theme.isDarkLike;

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

  const [showAddModal, setShowAddModal] = useState(false);
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  // وضع عرض الأذكار: الصيغ (القائمة) أو التصنيف (مجمّعة حسب الفئة)
  const [viewMode, setViewMode] = useState<'forms' | 'categories'>('forms');

  const [arabicText, setArabicText] = useState('');
  const [transliteration, setTransliteration] = useState('');
  const [translation, setTranslation] = useState('');
  const [targetCount, setTargetCount] = useState<number>(33);
  const [selectedColor, setSelectedColor] = useState<string>(PRESET_COLORS[0]);

  useEffect(() => {
    soundService.initialize().catch(() => {});
  }, []);

  const activeItems = useMemo(
    () => tasbihItems.filter((item) => !item.isDeleted),
    [tasbihItems]
  );

  const activeDhikr: TasbihItem | undefined = useMemo(
    () => getSelectedItem() ?? activeItems[0],
    [getSelectedItem, activeItems]
  );

  const streak = getStreak();

  const displayItems = useMemo(() => {
    if (viewMode !== 'categories') return activeItems;
    const order = ['traditional', 'morning', 'evening', 'after-prayer', 'custom'];
    return [...activeItems].sort(
      (a, b) => order.indexOf(a.category) - order.indexOf(b.category)
    );
  }, [activeItems, viewMode]);

  const handleToggleSound = useCallback(() => {
    const next = !settings.soundEnabled;
    updateSettings({ soundEnabled: next });
    if (next && settings.vibrationEnabled) hapticService.trigger('select');
  }, [
    settings.soundEnabled,
    settings.vibrationEnabled,
    updateSettings,
  ]);

  const handleToggleVibration = useCallback(() => {
    const next = !settings.vibrationEnabled;
    updateSettings({ vibrationEnabled: next });
    if (next) hapticService.trigger('tap');
  }, [settings.vibrationEnabled, updateSettings]);

  const handleEditPledge = useCallback(() => {
    const pledges = [100, 300, 500, 1000];
    Alert.alert(
      isArabic ? 'العهد اليومي' : 'Daily Pledge',
      isArabic ? 'اختر هدف اليوم' : 'Choose your daily goal',
      [
        ...pledges.map((n) => ({
          text: `${n}`,
          onPress: () => {
            if (settings.vibrationEnabled) hapticService.trigger('select');
            updateSettings({ dailyGoal: n });
          },
        })),
        { text: t('cancel') || 'إلغاء', style: 'cancel' as const },
      ]
    );
  }, [isArabic, settings.vibrationEnabled, t, updateSettings]);

  const handleIncrement = useCallback(() => {
    if (!activeDhikr) return;
    const nextCount = activeDhikr.count + 1;
    const hitTarget = nextCount === activeDhikr.targetCount;
    const hitMilestone = !hitTarget && nextCount > 0 && nextCount % 33 === 0;

    if (settings.vibrationEnabled) {
      if (hitTarget) {
        hapticService.trigger('complete');
      } else if (settings.hapticPerCountEnabled ?? true) {
        const interval = Math.max(1, settings.hapticCountInterval ?? 1);
        if (interval === 1) {
          hapticService.trigger(hitMilestone ? 'milestone' : 'tap');
        } else if (nextCount % interval === 0 || hitMilestone) {
          hapticService.trigger('milestone');
        }
      }
    }

    if (settings.soundEnabled) {
      if (hitTarget && settings.completionSound) {
        soundService.playCompletionSync();
      } else {
        soundService.playClickSync();
      }
    }

    updateTasbihCount(activeDhikr.id, true);
  }, [
    activeDhikr,
    settings.vibrationEnabled,
    settings.hapticPerCountEnabled,
    settings.hapticCountInterval,
    settings.soundEnabled,
    settings.completionSound,
    updateTasbihCount,
  ]);

  const handleDecrement = useCallback(() => {
    if (!activeDhikr || activeDhikr.count <= 0) return;
    if (settings.vibrationEnabled) hapticService.trigger('undo');
    if (settings.soundEnabled) soundService.playClickSync();
    updateTasbihCount(activeDhikr.id, false);
  }, [activeDhikr, settings.vibrationEnabled, settings.soundEnabled, updateTasbihCount]);

  const handleReset = useCallback(() => {
    if (!activeDhikr || activeDhikr.count <= 0) return;
    Alert.alert(
      t('resetCounter') || 'تصفير العداد',
      t('resetCounterConfirm', { dhikr: activeDhikr.arabicText }) ||
        `هل تريد تصفير عداد "${activeDhikr.arabicText}"؟`,
      [
        { text: t('cancel') || 'إلغاء', style: 'cancel' },
        {
          text: t('reset') || 'تصفير',
          style: 'destructive',
          onPress: () => {
            if (settings.vibrationEnabled) hapticService.trigger('reset');
            resetTasbih(activeDhikr.id);
          },
        },
      ]
    );
  }, [activeDhikr, resetTasbih, settings.vibrationEnabled, t]);

  const handleAddSubmit = useCallback(() => {
    if (!arabicText.trim()) {
      Alert.alert(t('error') || 'تنبيه', t('pleaseEnterArabicText') || 'أدخل النص العربي أولاً');
      return;
    }
    addCustomTasbih({
      arabicText: arabicText.trim(),
      transliteration: transliteration.trim() || arabicText.trim(),
      translation: translation.trim() || arabicText.trim(),
      targetCount: Math.max(1, targetCount || 33),
      color: selectedColor as `#${string}`,
      category: 'custom',
    });
    if (settings.vibrationEnabled) hapticService.trigger('complete');
    setArabicText('');
    setTransliteration('');
    setTranslation('');
    setTargetCount(33);
    setShowAddModal(false);
  }, [
    arabicText,
    transliteration,
    translation,
    targetCount,
    selectedColor,
    addCustomTasbih,
    settings.vibrationEnabled,
    t,
  ]);

  if (isLoading || !activeDhikr) {
    return (
      <ThemedBackground>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.secondary} />
        </View>
      </ThemedBackground>
    );
  }

  const accentColor = isGolden ? '#FFD166' : isDark ? '#D4A853' : '#B95729';

  return (
    <ThemedBackground testID="tasbih-screen">
      {/* الشريط العلوي: إضافة + تصنيف/صيغ + لوحة المتصدرين + الإحصائيات */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => setShowAddModal(true)}
          style={[styles.addSquare, { backgroundColor: theme.buttonBg }]}
          accessibilityLabel={t('add') || 'إضافة'}
        >
          <Plus size={20} color={theme.buttonText} />
        </TouchableOpacity>

        <View style={[styles.segmented, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {([
            { id: 'categories' as const, label: isArabic ? 'التصنيف' : 'Categories' },
            { id: 'forms' as const, label: isArabic ? 'الصيغ' : 'Forms' },
          ]).map((opt) => {
            const selected = viewMode === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => {
                  if (settings.vibrationEnabled) hapticService.trigger('select');
                  setViewMode(opt.id);
                }}
                style={[
                  styles.segmentBtn,
                  selected && { backgroundColor: theme.buttonBg },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: selected ? theme.buttonText : theme.textSecondary },
                    androidTextFix,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          onPress={() => setShowLeaderboardModal(true)}
          style={[
            styles.topCircleBtn,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
          accessibilityLabel={isArabic ? 'لوحة المتصدرين' : 'Leaderboard'}
        >
          <Trophy size={17} color={theme.secondary} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push('/statistics')}
          style={[
            styles.topCircleBtn,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
          accessibilityLabel={t('statistics') || 'الإحصائيات'}
        >
          <BarChart3 size={17} color={theme.secondary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 12) + 100 },
        ]}
      >
        {/* Horizontal Dhikr Selector Pills */}
        <FlatList
          horizontal
          data={displayItems}
          keyExtractor={(item) => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          renderItem={({ item }) => {
            const selected = item.id === activeDhikr.id;
            return (
              <TouchableOpacity
                onPress={() => {
                  if (settings.vibrationEnabled) hapticService.trigger('select');
                  setSelectedItem(item.id);
                }}
                onLongPress={() => {
                  if (item.category === 'custom') {
                    Alert.alert(
                      isArabic ? 'حذف التسبيح' : 'Delete Tasbih',
                      item.arabicText,
                      [
                        { text: t('cancel') || 'إلغاء', style: 'cancel' },
                        {
                          text: t('delete') || 'حذف',
                          style: 'destructive',
                          onPress: () => deleteTasbih(item.id),
                        },
                      ]
                    );
                  }
                }}
                style={[
                  styles.dhikrTabPill,
                  {
                    backgroundColor: selected ? theme.buttonBg : theme.card,
                    borderColor: selected ? theme.secondary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dhikrTabText,
                    { color: selected ? theme.buttonText : theme.text },
                    androidTextFix,
                  ]}
                  numberOfLines={1}
                >
                  {item.arabicText}
                </Text>
              </TouchableOpacity>
            );
          }}
          ListFooterComponent={
            <TouchableOpacity
              onPress={() => setShowAddModal(true)}
              style={[
                styles.addChipBtn,
                { backgroundColor: theme.card, borderColor: theme.secondary },
              ]}
            >
              <Plus size={15} color={theme.secondary} />
              <Text style={[styles.addChipText, { color: theme.secondary }, androidTextFix]}>
                {t('add') || 'إضافة'}
              </Text>
            </TouchableOpacity>
          }
        />

        {/* بطاقة العهد اليومي */}
        <TasbihCovenantCard
          todayCount={stats.todayCount}
          pledge={settings.dailyGoal || 300}
          streak={streak}
          isArabic={isArabic}
          onEditPledge={handleEditPledge}
          soundEnabled={settings.soundEnabled}
          vibrationEnabled={settings.vibrationEnabled}
          onToggleSound={handleToggleSound}
          onToggleVibration={handleToggleVibration}
        />

        {/* مشهد الليل: الذكر + حلقة العدّ */}
        <TasbihSceneCanvas
          activeDhikr={activeDhikr}
          dhikrList={activeItems}
          showTransliteration={settings.showTransliteration}
          showTranslation={settings.showTranslation}
          isArabic={isArabic}
          onIncrement={handleIncrement}
          onSelectDhikr={setSelectedItem}
          onOpenPicker={() => setShowPickerModal(true)}
          onChangeTarget={(target) => {
            if (settings.vibrationEnabled) hapticService.trigger('select');
            updateTasbihTarget(activeDhikr.id, target);
          }}
          onOpenAddModal={() => setShowAddModal(true)}
        />

        {/* شريط سفلي: تصفير/تراجع + صوت الذكر */}
        <View style={styles.bottomBar}>
          <View style={styles.bottomActionsCol}>
            <TouchableOpacity
              onPress={handleReset}
              disabled={activeDhikr.count <= 0}
              style={[
                styles.resetPill,
                {
                  backgroundColor: theme.buttonBg,
                  opacity: activeDhikr.count <= 0 ? 0.4 : 1,
                },
              ]}
              accessibilityLabel={t('reset') || 'تصفير'}
            >
              <RotateCcw size={15} color={theme.buttonText} />
              <Text style={[styles.resetPillText, { color: theme.buttonText }, androidTextFix]}>
                {t('reset') || 'تصفير'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleDecrement}
              disabled={activeDhikr.count <= 0}
              style={[
                styles.resetPill,
                {
                  backgroundColor: theme.card,
                  borderWidth: 1,
                  borderColor: theme.border,
                  opacity: activeDhikr.count <= 0 ? 0.4 : 1,
                },
              ]}
              accessibilityLabel={t('undo') || 'تراجع'}
            >
              <Minus size={15} color={accentColor} />
              <Text style={[styles.resetPillText, { color: theme.text }, androidTextFix]}>
                {t('undo') || 'تراجع'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.audioWrap}>
            <TasbihFocusAudioBar
              activeDhikrAr={activeDhikr.arabicText}
              activeDhikrEn={activeDhikr.transliteration}
              isArabic={isArabic}
              vibrationEnabled={settings.vibrationEnabled}
            />
          </View>
        </View>

        <AdBanner />
      </ScrollView>

      {/* Dhikr Quick Picker Modal */}
      <Modal
        visible={showPickerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPickerModal(false)}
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
                {isArabic ? 'اختر الذكر' : 'Select Dhikr'}
              </Text>
              <TouchableOpacity onPress={() => setShowPickerModal(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.pickerScroll}>
              {activeItems.map((item) => {
                const selected = item.id === activeDhikr.id;
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.pickerRow,
                      {
                        backgroundColor: selected ? theme.primaryLight : theme.cardElevated,
                        borderColor: selected ? theme.secondary : theme.border,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.pickerInfo}
                      onPress={() => {
                        setSelectedItem(item.id);
                        setShowPickerModal(false);
                      }}
                    >
                      <Text style={[styles.pickerAr, { color: theme.text }, androidTextFix]}>
                        {item.arabicText}
                      </Text>
                      <Text style={[styles.pickerSub, { color: theme.textSecondary }]}>
                        {item.count} / {item.targetCount}
                      </Text>
                    </TouchableOpacity>
                    {selected ? <Check size={17} color={theme.secondary} /> : null}
                    {item.category === 'custom' && activeItems.length > 1 ? (
                      <TouchableOpacity
                        onPress={() => deleteTasbih(item.id)}
                        style={styles.deleteBtn}
                      >
                        <Trash2 size={16} color="#EF4444" />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Custom Dhikr Modal */}
      <Modal
        visible={showAddModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }, androidTextFix]}>
                {t('addNewTasbih') || 'إضافة تسبيح جديد'}
              </Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.formBody}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }, androidTextFix]}>
                {t('arabicText') || 'النص العربي'} *
              </Text>
              <TextInput
                value={arabicText}
                onChangeText={setArabicText}
                placeholder={t('arabicTextPlaceholder') || 'مثال: سبحان الله وبحمده'}
                placeholderTextColor={theme.textSecondary}
                style={[styles.textInput, { borderColor: theme.border, color: theme.text }]}
              />

              <Text style={[styles.inputLabel, { color: theme.textSecondary }, androidTextFix]}>
                {t('transliteration') || 'النطق بالحروف اللاتينية (اختياري)'}
              </Text>
              <TextInput
                value={transliteration}
                onChangeText={setTransliteration}
                placeholder="Subhanallahi wa bihamdihi"
                placeholderTextColor={theme.textSecondary}
                style={[styles.textInput, { borderColor: theme.border, color: theme.text }]}
              />

              <Text style={[styles.inputLabel, { color: theme.textSecondary }, androidTextFix]}>
                {t('translation') || 'المعنى أو الترجمة (اختياري)'}
              </Text>
              <TextInput
                value={translation}
                onChangeText={setTranslation}
                placeholder="Glory and praise be to Allah"
                placeholderTextColor={theme.textSecondary}
                style={[styles.textInput, { borderColor: theme.border, color: theme.text }]}
              />

              <Text style={[styles.inputLabel, { color: theme.textSecondary }, androidTextFix]}>
                {t('targetCount') || 'العدد المستهدف'}
              </Text>
              <View style={styles.presetRow}>
                {TARGET_PRESETS.map((preset) => {
                  const selected = targetCount === preset;
                  return (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => setTargetCount(preset)}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: selected ? theme.buttonBg : theme.cardElevated,
                          borderColor: selected ? theme.secondary : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          { color: selected ? theme.buttonText : theme.text },
                        ]}
                      >
                        {preset}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.colorRow}>
                {PRESET_COLORS.map((c) => (
                  <TouchableOpacity
                    key={c}
                    onPress={() => setSelectedColor(c)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: c },
                      selectedColor === c && { borderColor: theme.secondary, borderWidth: 3 },
                    ]}
                  />
                ))}
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                onPress={() => setShowAddModal(false)}
                style={[styles.footerBtn, { borderColor: theme.border, borderWidth: 1 }]}
              >
                <Text style={[styles.footerBtnText, { color: theme.text }]}>
                  {t('cancel') || 'إلغاء'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleAddSubmit}
                style={[styles.footerBtn, { backgroundColor: theme.buttonBg }]}
              >
                <Text style={[styles.footerBtnText, { color: theme.buttonText }]}>
                  {t('save') || 'حفظ'}
                </Text>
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
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addSquare: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmented: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 999,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '800',
  },
  topCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  bottomActionsCol: {
    gap: 6,
  },
  resetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 13,
  },
  resetPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  audioWrap: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 12,
  },
  chipsRow: {
    gap: 8,
    paddingHorizontal: 2,
  },
  dhikrTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  dhikrTabText: {
    fontSize: 13,
    fontWeight: '700',
    maxWidth: 150,
  },
  dhikrTabCount: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  addChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  addChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  utilityBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  utilitySide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  utilIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.35,
  },
  centerStatsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  centerStatText: {
    fontSize: 12,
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
    gap: 14,
    maxHeight: '85%',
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
  pickerScroll: {
    maxHeight: 360,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
  },
  pickerInfo: {
    flex: 1,
  },
  pickerAr: {
    fontSize: 15,
    fontWeight: '800',
  },
  pickerSub: {
    fontSize: 11,
    marginTop: 2,
  },
  deleteBtn: {
    padding: 6,
  },
  formBody: {
    gap: 10,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetText: {
    fontSize: 12,
    fontWeight: '800',
  },
  colorRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  footerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  footerBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});

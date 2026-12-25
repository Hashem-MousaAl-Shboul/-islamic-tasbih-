import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  BarChart3,
  Check,
  Minus,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import { useTasbihStore, type TasbihItem } from '@/hooks/useTasbihStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { ThemedBackground } from '@/components/ThemedBackground';
import { TasbihSceneCanvas } from '@/components/TasbihSceneCanvas';
import { TasbihFocusAudioBar } from '@/components/TasbihFocusAudioBar';
import { TasbihLeaderboardModal } from '@/components/TasbihLeaderboardModal';
import AdBanner from '@/components/AdBanner';
import { hapticService } from '@/utils/hapticService';
import { soundService } from '@/utils/soundService';
import { androidTextFix } from '@/utils/androidOptimizations';

const PRESET_COLORS = [
  '#B4561F',
  '#3777A8',
  '#7656A8',
  '#D9874D',
  '#C4603A',
  '#B85D78',
] as const;

const TARGET_PRESETS = [33, 99, 100, 1000];

export default function TasbihScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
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

  const [showAddModal, setShowAddModal] = useState(false);
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [adHeight, setAdHeight] = useState(0);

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

  // مرجع ثابت حتى لا يُعاد رسم المشهد كاملاً بسبب تغيّر دالة الضغط
  const incrementRef = useRef(handleIncrement);
  useLayoutEffect(() => { incrementRef.current = handleIncrement; }, [handleIncrement]);
  const onSceneIncrement = useCallback(() => incrementRef.current(), []);
  const onOpenPicker = useCallback(() => setShowPickerModal(true), []);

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

  // يُغلق قائمة الأدوات قبل فتح نافذة أخرى (iOS لا يعرض نافذتين معاً)
  const fromMenu = (action: () => void) => {
    setShowMenu(false);
    setTimeout(action, 350);
  };

  const menuActions = [
    { label: isArabic ? 'تغيير الذكر' : 'Change dhikr', Icon: Sparkles, onPress: () => fromMenu(() => setShowPickerModal(true)) },
    { label: t('add') || (isArabic ? 'إضافة' : 'Add'), Icon: Plus, onPress: () => fromMenu(() => setShowAddModal(true)) },
    { label: t('undo') || (isArabic ? 'تراجع' : 'Undo'), Icon: Minus, disabled: activeDhikr.count <= 0, onPress: handleDecrement },
    { label: t('reset') || (isArabic ? 'تصفير' : 'Reset'), Icon: RotateCcw, disabled: activeDhikr.count <= 0, onPress: () => fromMenu(handleReset) },
    { label: t('sound') || (isArabic ? 'الصوت' : 'Sound'), Icon: settings.soundEnabled ? Volume2 : VolumeX, active: settings.soundEnabled, onPress: () => updateSettings({ soundEnabled: !settings.soundEnabled }) },
    { label: t('vibration') || (isArabic ? 'الاهتزاز' : 'Vibration'), Icon: Vibrate, active: settings.vibrationEnabled, onPress: () => updateSettings({ vibrationEnabled: !settings.vibrationEnabled }) },
    { label: t('statistics') || (isArabic ? 'الإحصائيات' : 'Statistics'), Icon: BarChart3, onPress: () => fromMenu(() => router.push('/statistics')) },
    { label: isArabic ? 'المتصدرون' : 'Leaderboard', Icon: Trophy, onPress: () => fromMenu(() => setShowLeaderboardModal(true)) },
  ];

  const tabBarSpace = Math.max(insets.bottom, 10) + 66;

  return (
    <View style={styles.screen} testID="tasbih-screen">
      <TasbihSceneCanvas
        activeDhikr={activeDhikr}
        showTransliteration={settings.showTransliteration}
        showTranslation={settings.showTranslation}
        isArabic={isArabic}
        topInset={insets.top}
        bottomInset={tabBarSpace + adHeight}
        onIncrement={onSceneIncrement}
        onOpenPicker={onOpenPicker}
      />

      <TouchableOpacity
        onPress={() => setShowMenu(true)}
        style={[styles.menuBtn, { top: insets.top + 8, backgroundColor: theme.card, borderColor: theme.border }]}
        accessibilityRole="button"
        accessibilityLabel={isArabic ? 'أدوات التسبيح' : 'Tasbih tools'}
      >
        <MoreHorizontal size={20} color={theme.text} />
      </TouchableOpacity>

      <View
        style={[styles.adSlot, { bottom: tabBarSpace }]}
        onLayout={(e) => setAdHeight(e.nativeEvent.layout.height)}
      >
        <AdBanner />
      </View>

      <Modal visible={showMenu} transparent animationType="slide" onRequestClose={() => setShowMenu(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.menuDismiss} onPress={() => setShowMenu(false)} accessibilityLabel={t('cancel') || 'إلغاء'} />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + 18 },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }, androidTextFix]}>
                {isArabic
                  ? `اليوم ${stats.todayCount} · الإجمالي ${stats.totalCount} · ${streak} يوم`
                  : `Today ${stats.todayCount} · Total ${stats.totalCount} · ${streak} days`}
              </Text>
              <TouchableOpacity onPress={() => setShowMenu(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.menuGrid}>
              {menuActions.map(({ label, Icon, onPress, active, disabled }) => (
                <TouchableOpacity
                  key={label}
                  onPress={onPress}
                  disabled={disabled}
                  style={[
                    styles.menuItem,
                    {
                      backgroundColor: active ? theme.primaryLight : theme.cardElevated,
                      borderColor: active ? theme.secondary : theme.border,
                    },
                    disabled && styles.disabledBtn,
                  ]}
                >
                  <Icon size={20} color={theme.text} />
                  <Text style={[styles.menuLabel, { color: theme.text }, androidTextFix]} numberOfLines={1}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.presetRow}>
              {TARGET_PRESETS.map((preset) => {
                const selected = activeDhikr.targetCount === preset;
                return (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => updateTasbihTarget(activeDhikr.id, preset)}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: selected ? theme.buttonBg : theme.cardElevated,
                        borderColor: selected ? theme.secondary : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.presetText, { color: selected ? theme.buttonText : theme.text }]}>{preset}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TasbihFocusAudioBar
              activeDhikrAr={activeDhikr.arabicText}
              activeDhikrEn={activeDhikr.transliteration}
              isArabic={isArabic}
              vibrationEnabled={settings.vibrationEnabled}
            />
          </View>
        </View>
      </Modal>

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
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.35,
  },
  screen: { flex: 1 },
  menuBtn: {
    position: 'absolute',
    left: 12,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 249, 240, 0.75)',
    borderWidth: 1,
    borderColor: '#D5B7A2',
  },
  adSlot: { position: 'absolute', left: 0, right: 0 },
  menuDismiss: { flex: 1 },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  menuItem: {
    width: '23%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  menuLabel: { fontSize: 11, fontWeight: '700' },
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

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
  Flame,
  Minus,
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
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import { TasbihSceneCanvas } from '@/components/TasbihSceneCanvas';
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
  const utilitySurface = isGolden
    ? 'rgba(26, 22, 12, 0.92)'
    : isDark
      ? 'rgba(35, 40, 56, 0.92)'
      : 'rgba(255, 253, 249, 0.94)';

  return (
    <ThemedBackground testID="tasbih-screen">
      <UnifiedHeader
        title={t('tasbih') || 'التسبيح'}
        subtitle={
          isArabic
            ? `اليوم: ${stats.todayCount} · الإجمالي: ${stats.totalCount}`
            : `Today: ${stats.todayCount} · Total: ${stats.totalCount}`
        }
        rightAction={
          <TouchableOpacity
            onPress={() => router.push('/statistics')}
            style={[
              styles.headerIconBtn,
              {
                backgroundColor: isGolden
                  ? 'rgba(245, 196, 81, 0.16)'
                  : 'rgba(255, 255, 255, 0.14)',
              },
            ]}
            accessibilityLabel={t('statistics') || 'الإحصائيات'}
          >
            <BarChart3 size={18} color={isGolden ? '#FFD166' : '#FFFFFF'} />
          </TouchableOpacity>
        }
      />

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
          data={activeItems}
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
                <Text
                  style={[
                    styles.dhikrTabCount,
                    {
                      color: selected
                        ? theme.buttonText
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {item.count}/{item.targetCount}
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

        {/* Desert Sanctuary Canvas */}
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

        {/* Relaxing Focus Loop Audio Bar */}
        <TasbihFocusAudioBar
          activeDhikrAr={activeDhikr.arabicText}
          activeDhikrEn={activeDhikr.transliteration}
          isArabic={isArabic}
          vibrationEnabled={settings.vibrationEnabled}
        />

        {/* Floating Action & Stats Utility Bar */}
        <View
          style={[
            styles.utilityBar,
            { backgroundColor: utilitySurface, borderColor: theme.border },
          ]}
        >
          <View style={styles.utilitySide}>
            <TouchableOpacity
              onPress={() => {
                const next = !settings.soundEnabled;
                updateSettings({ soundEnabled: next });
                if (next && settings.vibrationEnabled) hapticService.trigger('select');
              }}
              style={[
                styles.utilIconBtn,
                settings.soundEnabled && { backgroundColor: theme.primaryLight },
              ]}
              accessibilityLabel={t('sound') || 'الصوت'}
            >
              {settings.soundEnabled ? (
                <Volume2 size={17} color={accentColor} />
              ) : (
                <VolumeX size={17} color={theme.textSecondary} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                const next = !settings.vibrationEnabled;
                updateSettings({ vibrationEnabled: next });
                if (next) hapticService.trigger('tap');
              }}
              style={[
                styles.utilIconBtn,
                settings.vibrationEnabled && { backgroundColor: theme.primaryLight },
              ]}
              accessibilityLabel={t('vibration') || 'الاهتزاز'}
            >
              <Vibrate
                size={17}
                color={settings.vibrationEnabled ? accentColor : theme.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => router.push('/statistics')}
            style={styles.centerStatsBtn}
          >
            <Sparkles size={13} color={accentColor} />
            <Text style={[styles.centerStatText, { color: theme.text }]}>
              {t('today') || 'اليوم'}: {stats.todayCount}
            </Text>
            <Text style={{ color: theme.textSecondary }}>·</Text>
            <Flame size={13} color="#F59E0B" />
            <Text style={[styles.centerStatText, { color: theme.text }]}>
              {streak} {t('days') || 'يوم'}
            </Text>
          </TouchableOpacity>

          <View style={styles.utilitySide}>
            <TouchableOpacity
              onPress={() => setShowLeaderboardModal(true)}
              style={[styles.utilIconBtn, { backgroundColor: theme.primaryLight }]}
              accessibilityLabel={isArabic ? 'لوحة المتصدرين' : 'Leaderboard'}
            >
              <Trophy size={16} color={accentColor} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleDecrement}
              disabled={activeDhikr.count <= 0}
              style={[styles.utilIconBtn, activeDhikr.count <= 0 && styles.disabledBtn]}
              accessibilityLabel={t('undo') || 'تراجع'}
            >
              <Minus size={17} color={theme.text} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleReset}
              disabled={activeDhikr.count <= 0}
              style={[styles.utilIconBtn, activeDhikr.count <= 0 && styles.disabledBtn]}
              accessibilityLabel={t('reset') || 'تصفير'}
            >
              <RotateCcw size={16} color={theme.text} />
            </TouchableOpacity>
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

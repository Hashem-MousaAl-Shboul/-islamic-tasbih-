import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import {
  BarChart3,
  Bell,
  ChevronLeft,
  Compass,
  Crown,
  Download,
  FileText,
  Globe,
  Info,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Palette,
  RotateCcw,
  Share2,
  Shield,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  Upload,
  User,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react-native';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTasbihStore, type BackgroundThemeKey } from '@/hooks/useTasbihStore';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useNotifications, sendTestNotification } from '@/hooks/useNotifications';
import { useTheme, type ColorThemeKey, type ThemeMode } from '@/theme/ThemeProvider';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import { LanguagePicker } from '@/components/LanguagePicker';
import { ColorThemePicker } from '@/components/ColorThemePicker';
import CompassStylePicker from '@/components/CompassStylePicker';
import AdBanner from '@/components/AdBanner';
import { hapticService, type HapticIntensity } from '@/utils/hapticService';
import { contactViaWhatsApp, rateApp, shareApp } from '@/utils/globalUtils';
import { androidTextFix } from '@/utils/androidOptimizations';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useTheme();
  const { t, currentLanguage, getCurrentLanguageInfo } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';

  const {
    tasbihItems,
    settings,
    dailyHistory,
    updateSettings,
    resetAllData,
    importBackupData,
  } = useTasbihStore();
  const { user, profile, logout } = useAuthStore();
  const isAuthenticated = Boolean(user);
  const {
    toggleNotifications,
    toggleMorningReminder,
    toggleEveningReminder,
    isExpoGoEnvironment,
  } = useNotifications();

  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showCompassPicker, setShowCompassPicker] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [notifLoading, setNotifLoading] = useState(false);

  const displayName =
    profile?.name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    t('user');
  const displayEmail = profile?.email || user?.email || '';
  const photoURL =
    profile?.photoURL ||
    (user?.user_metadata?.avatar_url as string | undefined) ||
    (user?.user_metadata?.picture as string | undefined) ||
    null;

  const languageInfo = useMemo(() => getCurrentLanguageInfo(), [getCurrentLanguageInfo]);
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const buildNumber =
    Platform.OS === 'ios'
      ? (Constants.expoConfig?.ios?.buildNumber ?? '1')
      : String(Constants.expoConfig?.android?.versionCode ?? 1);

  const handleSelectThemeMode = useCallback(
    (mode: ThemeMode) => {
      updateSettings({ theme: mode });
      if (settings.vibrationEnabled) hapticService.trigger('select');
    },
    [settings.vibrationEnabled, updateSettings]
  );

  const handleToggleNotifs = async () => {
    if (notifLoading) return;
    setNotifLoading(true);
    try {
      await toggleNotifications(!settings.notificationsEnabled);
    } finally {
      setNotifLoading(false);
    }
  };

  const handleExportBackup = async () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        version: appVersion,
        settings,
        tasbihItems,
        dailyHistory,
      },
      null,
      2
    );
    await Clipboard.setStringAsync(payload);
    Alert.alert(
      isArabic ? 'تم النسخ' : 'Backup Copied',
      isArabic
        ? 'تم نسخ بيانات النسخة الاحتياطية إلى الحافظة بنجاح'
        : 'Backup JSON has been copied to your clipboard.'
    );
  };

  const handleImportBackup = () => {
    try {
      const parsed = JSON.parse(importText) as {
        settings?: Partial<typeof settings>;
        tasbihItems?: typeof tasbihItems;
        dailyHistory?: typeof dailyHistory;
      };
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid');
      importBackupData(parsed);
      setImportText('');
      setShowImportModal(false);
      Alert.alert(
        isArabic ? 'تمت الاستعادة' : 'Restored',
        isArabic ? 'تمت استعادة النسخة الاحتياطية بنجاح' : 'Backup restored successfully.'
      );
    } catch {
      Alert.alert(
        t('error') || 'خطأ',
        isArabic ? 'تنسيق JSON غير صالح' : 'Invalid backup JSON format'
      );
    }
  };

  const handleResetAll = () => {
    Alert.alert(
      t('deleteAllData') || 'حذف جميع البيانات',
      t('resetDataConfirm') || 'سيتم إعادة ضبط جميع الأذكار والإعدادات. هل أنت متأكد؟',
      [
        { text: t('cancel') || 'إلغاء', style: 'cancel' },
        {
          text: t('delete') || 'حذف',
          style: 'destructive',
          onPress: () => void resetAllData(),
        },
      ]
    );
  };

  const handleSignOut = () => {
    Alert.alert(
      t('signOut') || 'تسجيل الخروج',
      t('logoutConfirm') || 'هل تريد تسجيل الخروج؟',
      [
        { text: t('cancel') || 'إلغاء', style: 'cancel' },
        {
          text: t('signOut') || 'تسجيل الخروج',
          style: 'destructive',
          onPress: () => {
            void logout().then(() => router.replace('/(auth)/sign-in'));
          },
        },
      ]
    );
  };

  const accent = theme.secondary;

  return (
    <ThemedBackground testID="settings-screen">
      <UnifiedHeader title={t('settings') || 'الإعدادات'} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 12) + 100 },
        ]}
      >
        {/* Account Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.accountRow}>
            {photoURL ? (
              <Image source={{ uri: photoURL }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatarPlaceholder, { backgroundColor: theme.primaryLight }]}>
                <User size={22} color={accent} />
              </View>
            )}
            <View style={styles.accountText}>
              <Text style={[styles.accountName, { color: theme.text }, androidTextFix]}>
                {isAuthenticated ? displayName : isArabic ? 'وضع الزائر' : 'Guest Mode'}
              </Text>
              <Text style={[styles.accountEmail, { color: theme.textSecondary }]}>
                {isAuthenticated && displayEmail
                  ? displayEmail
                  : isArabic
                    ? 'سجّل الدخول بحساب Google'
                    : 'Sign in with Google'}
              </Text>
            </View>
            {isAuthenticated ? (
              <TouchableOpacity
                onPress={handleSignOut}
                style={[styles.authActionPill, { backgroundColor: 'rgba(239,68,68,0.14)' }]}
              >
                <LogOut size={15} color="#EF4444" />
                <Text style={[styles.authActionText, { color: '#EF4444' }]}>
                  {t('signOut') || 'خروج'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => router.push('/(auth)/sign-in')}
                style={[styles.authActionPill, { backgroundColor: theme.buttonBg }]}
              >
                <LogIn size={15} color={theme.buttonText} />
                <Text style={[styles.authActionText, { color: theme.buttonText }]}>
                  {isArabic ? 'دخول' : 'Sign In'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Appearance: 3 Theme Cards (Light / Dark / Golden) */}
        <Text style={[styles.sectionHeader, { color: theme.textSecondary }, androidTextFix]}>
          {t('appearance') || 'المظهر والسمات'}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.subLabel, { color: theme.textSecondary }, androidTextFix]}>
            {isArabic ? 'نمط العرض' : 'Theme Mode'}
          </Text>
          <View style={styles.themeRow}>
            {(
              [
                {
                  id: 'light' as ThemeMode,
                  labelAr: 'فاتح',
                  labelEn: 'Light',
                  icon: Sun,
                  bg: '#F7F4EE',
                  fg: '#173B2D',
                },
                {
                  id: 'dark' as ThemeMode,
                  labelAr: 'داكن',
                  labelEn: 'Dark',
                  icon: Moon,
                  bg: '#1B1F2E',
                  fg: '#FFFFFF',
                },
                {
                  id: 'golden' as ThemeMode,
                  labelAr: 'ذهبي فاخر',
                  labelEn: 'Golden',
                  icon: Crown,
                  bg: '#1A160C',
                  fg: '#F5C451',
                },
              ] as const
            ).map((opt) => {
              const selected = settings.theme === opt.id;
              const Icon = opt.icon;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => handleSelectThemeMode(opt.id)}
                  style={[
                    styles.themeCard,
                    {
                      backgroundColor: opt.bg,
                      borderColor: selected ? accent : theme.border,
                      borderWidth: selected ? 2.5 : 1,
                    },
                  ]}
                >
                  <Icon size={18} color={opt.fg} />
                  <Text style={[styles.themeCardText, { color: opt.fg }, androidTextFix]}>
                    {isArabic ? opt.labelAr : opt.labelEn}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            onPress={() => setShowColorPicker(true)}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <Palette size={18} color="#8B6BC4" />
              <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                {t('colorTheme') || 'الألوان والخلفيات'}
              </Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowCompassPicker(true)}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <Compass size={18} color="#3777A8" />
              <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                {t('compassAppearance') || 'مظهر بوصلة القبلة'}
              </Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowLanguagePicker(true)}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <Globe size={18} color="#2D8B6F" />
              <View>
                <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                  {t('language') || 'اللغة'}
                </Text>
                <Text style={[styles.navSub, { color: theme.textSecondary }]}>
                  {languageInfo?.nativeName || 'العربية'}
                </Text>
              </View>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Interaction & Statistics */}
        <Text style={[styles.sectionHeader, { color: theme.textSecondary }, androidTextFix]}>
          {t('interaction') || 'التفاعل والإحصائيات'}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => router.push('/statistics')}
            style={styles.navRowNoBorder}
          >
            <View style={styles.navLeft}>
              <BarChart3 size={18} color={accent} />
              <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                {t('statistics') || 'الإحصائيات اليومية'}
              </Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <View style={[styles.switchRow, { borderTopColor: theme.border }]}>
            <View style={styles.navLeft}>
              <Volume2 size={18} color="#238A86" />
              <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                {t('sound') || 'صوت التسبيح'}
              </Text>
            </View>
            <Switch
              value={settings.soundEnabled}
              onValueChange={(v) => updateSettings({ soundEnabled: v })}
              trackColor={{ false: theme.border, true: accent }}
            />
          </View>

          <View style={[styles.switchRow, { borderTopColor: theme.border }]}>
            <View style={styles.navLeft}>
              <Vibrate size={18} color="#E07A3A" />
              <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                {t('vibration') || 'الاهتزاز'}
              </Text>
            </View>
            <Switch
              value={settings.vibrationEnabled}
              onValueChange={(v) => {
                updateSettings({ vibrationEnabled: v });
                if (v) hapticService.trigger('tap');
              }}
              trackColor={{ false: theme.border, true: accent }}
            />
          </View>

          {settings.vibrationEnabled && (
            <View style={[styles.intensityWrap, { borderTopColor: theme.border }]}>
              <Text style={[styles.subLabel, { color: theme.textSecondary }]}>
                {isArabic ? 'قوة الاهتزاز' : 'Haptic Intensity'}
              </Text>
              <View style={styles.intensityRow}>
                {(['light', 'medium', 'strong'] as HapticIntensity[]).map((lvl) => {
                  const selected = (settings.vibrationIntensity ?? 'medium') === lvl;
                  return (
                    <TouchableOpacity
                      key={lvl}
                      onPress={() => {
                        updateSettings({ vibrationIntensity: lvl });
                        hapticService.trigger('tap', lvl);
                      }}
                      style={[
                        styles.intensityChip,
                        {
                          backgroundColor: selected ? theme.buttonBg : theme.cardElevated,
                          borderColor: selected ? accent : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: selected ? theme.buttonText : theme.text,
                        }}
                      >
                        {lvl === 'light'
                          ? isArabic
                            ? 'خفيف'
                            : 'Light'
                          : lvl === 'medium'
                            ? isArabic
                              ? 'متوسط'
                              : 'Medium'
                            : isArabic
                              ? 'قوي'
                              : 'Strong'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        {/* Notifications */}
        <Text style={[styles.sectionHeader, { color: theme.textSecondary }, androidTextFix]}>
          {t('notifications') || 'التنبيهات والتذكير'}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          {isExpoGoEnvironment ? (
            <Text style={[styles.navSub, { color: theme.textSecondary }]}>
              {t('notificationsExpoGoWarning')}
            </Text>
          ) : (
            <>
              <View style={styles.switchRowNoBorder}>
                <View style={styles.navLeft}>
                  <Bell size={18} color={accent} />
                  <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                    {t('notifications') || 'تفعيل التذكيرات'}
                  </Text>
                </View>
                <Switch
                  value={settings.notificationsEnabled}
                  onValueChange={() => void handleToggleNotifs()}
                  disabled={notifLoading}
                  trackColor={{ false: theme.border, true: accent }}
                />
              </View>

              {settings.notificationsEnabled && (
                <>
                  <View style={[styles.switchRow, { borderTopColor: theme.border }]}>
                    <View style={styles.navLeft}>
                      <Sunrise size={18} color="#E07A3A" />
                      <Text style={[styles.navLabel, { color: theme.text }]}>
                        {t('morningReminder') || 'أذكار الصباح'}
                      </Text>
                    </View>
                    <Switch
                      value={settings.morningReminderEnabled}
                      onValueChange={(v) => void toggleMorningReminder(v)}
                      trackColor={{ false: theme.border, true: accent }}
                    />
                  </View>

                  <View style={[styles.switchRow, { borderTopColor: theme.border }]}>
                    <View style={styles.navLeft}>
                      <Sunset size={18} color="#8B5CF6" />
                      <Text style={[styles.navLabel, { color: theme.text }]}>
                        {t('eveningReminder') || 'أذكار المساء'}
                      </Text>
                    </View>
                    <Switch
                      value={settings.eveningReminderEnabled}
                      onValueChange={(v) => void toggleEveningReminder(v)}
                      trackColor={{ false: theme.border, true: accent }}
                    />
                  </View>

                  <TouchableOpacity
                    onPress={() => void sendTestNotification()}
                    style={[styles.navRow, { borderTopColor: theme.border }]}
                  >
                    <View style={styles.navLeft}>
                      <Bell size={18} color={accent} />
                      <Text style={[styles.navLabel, { color: theme.text }]}>
                        {t('sendTestNotification') || 'إرسال إشعار تجريبي'}
                      </Text>
                    </View>
                    <ChevronLeft size={18} color={theme.textSecondary} />
                  </TouchableOpacity>
                </>
              )}
            </>
          )}
        </View>

        {/* Backup & Data */}
        <Text style={[styles.sectionHeader, { color: theme.textSecondary }, androidTextFix]}>
          {isArabic ? 'النسخ الاحتياطي والبيانات' : 'Backup & Data'}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <TouchableOpacity onPress={() => void handleExportBackup()} style={styles.navRowNoBorder}>
            <View style={styles.navLeft}>
              <Download size={18} color="#2D8B6F" />
              <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                {isArabic ? 'نسخ احتياطي للبيانات (حافظة)' : 'Export Backup to Clipboard'}
              </Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowImportModal(true)}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <Upload size={18} color="#3777A8" />
              <Text style={[styles.navLabel, { color: theme.text }, androidTextFix]}>
                {isArabic ? 'استعادة نسخة احتياطية' : 'Restore Backup JSON'}
              </Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleResetAll}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <Trash2 size={18} color="#EF4444" />
              <Text style={[styles.navLabel, { color: '#EF4444' }, androidTextFix]}>
                {t('deleteAllData') || 'حذف جميع البيانات'}
              </Text>
            </View>
            <RotateCcw size={16} color="#EF4444" />
          </TouchableOpacity>
        </View>

        {/* Support & Legal */}
        <Text style={[styles.sectionHeader, { color: theme.textSecondary }, androidTextFix]}>
          {t('about') || 'حول التطبيق والدعم'}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <TouchableOpacity onPress={() => void rateApp()} style={styles.navRowNoBorder}>
            <View style={styles.navLeft}>
              <Star size={18} color={accent} />
              <Text style={[styles.navLabel, { color: theme.text }]}>{t('rateApp') || 'تقييم التطبيق'}</Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => void shareApp()}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <Share2 size={18} color="#3777A8" />
              <Text style={[styles.navLabel, { color: theme.text }]}>{t('shareApp') || 'مشاركة التطبيق'}</Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => void contactViaWhatsApp()}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <MessageCircle size={18} color="#25D366" />
              <Text style={[styles.navLabel, { color: theme.text }]}>{t('contactUs') || 'تواصل معنا'}</Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/privacy-policy')}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <Shield size={18} color="#2D8B6F" />
              <Text style={[styles.navLabel, { color: theme.text }]}>{t('privacy') || 'سياسة الخصوصية'}</Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/terms-of-use')}
            style={[styles.navRow, { borderTopColor: theme.border }]}
          >
            <View style={styles.navLeft}>
              <FileText size={18} color="#7656A8" />
              <Text style={[styles.navLabel, { color: theme.text }]}>{t('terms') || 'شروط الاستخدام'}</Text>
            </View>
            <ChevronLeft size={18} color={theme.textSecondary} />
          </TouchableOpacity>

          <View style={[styles.navRow, { borderTopColor: theme.border }]}>
            <View style={styles.navLeft}>
              <Info size={18} color={theme.textSecondary} />
              <Text style={[styles.navLabel, { color: theme.text }]}>
                {t('version') || 'الإصدار'}: v{appVersion} ({buildNumber})
              </Text>
            </View>
          </View>
        </View>

        <AdBanner />
      </ScrollView>

      <LanguagePicker visible={showLanguagePicker} onClose={() => setShowLanguagePicker(false)} />
      <ColorThemePicker
        visible={showColorPicker}
        onClose={() => setShowColorPicker(false)}
        currentTheme={(settings.colorTheme as ColorThemeKey) || 'gold'}
        onSelectTheme={(k) => updateSettings({ colorTheme: k })}
        currentBackground={settings.backgroundTheme}
        customBackgroundImage={settings.customBackgroundImage}
        onSelectBackground={(bg: BackgroundThemeKey, uri?: string | null) =>
          updateSettings({
            backgroundTheme: bg,
            customBackgroundImage: bg === 'custom' ? uri ?? null : null,
          })
        }
      />
      <CompassStylePicker visible={showCompassPicker} onClose={() => setShowCompassPicker(false)} />

      {/* Import Backup Modal */}
      <Modal
        visible={showImportModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowImportModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {isArabic ? 'استعادة نسخة احتياطية' : 'Restore Backup JSON'}
              </Text>
              <TouchableOpacity onPress={() => setShowImportModal(false)}>
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={importText}
              onChangeText={setImportText}
              multiline
              numberOfLines={6}
              placeholder='{"settings": ..., "tasbihItems": ...}'
              placeholderTextColor={theme.textSecondary}
              style={[styles.jsonArea, { borderColor: theme.border, color: theme.text }]}
            />
            <TouchableOpacity
              onPress={handleImportBackup}
              style={[styles.restoreBtn, { backgroundColor: theme.buttonBg }]}
            >
              <Text style={{ color: theme.buttonText, fontSize: 14, fontWeight: '800' }}>
                {isArabic ? 'استعادة البيانات' : 'Restore Data'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    gap: 10,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 4,
    marginTop: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountText: {
    flex: 1,
  },
  accountName: {
    fontSize: 15,
    fontWeight: '800',
  },
  accountEmail: {
    fontSize: 12,
    marginTop: 2,
  },
  authActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  authActionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  subLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeCard: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    gap: 6,
  },
  themeCardText: {
    fontSize: 12,
    fontWeight: '800',
  },
  navRowNoBorder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  navLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  navSub: {
    fontSize: 11,
    marginTop: 1,
  },
  switchRowNoBorder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  intensityWrap: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  intensityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  intensityChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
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
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  jsonArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 120,
    textAlignVertical: 'top',
    fontSize: 12,
  },
  restoreBtn: {
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
});

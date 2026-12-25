import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FileText, MessageCircle } from 'lucide-react-native';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { contactViaWhatsApp } from '@/utils/globalUtils';
import { androidTextFix } from '@/utils/androidOptimizations';

export default function TermsOfUseScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useLanguageStore();
  const theme = useTheme();

  const handleBack = () => {
    try {
      if (Platform.OS !== 'web' && router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/settings');
      }
    } catch {
      router.replace('/(tabs)/settings');
    }
  };

  const sections = [
    { title: t('termsAcceptTitle'), text: t('termsAcceptText') },
    { title: t('termsServiceTitle'), text: t('termsServiceText') },
    { title: t('termsUserTitle'), text: t('termsUserText') },
    { title: t('termsIPTitle'), text: t('termsIPText') },
    { title: t('termsDisclaimerTitle'), text: t('termsDisclaimerText') },
    { title: t('termsLiabilityTitle'), text: t('termsLiabilityText') },
    { title: t('termsIAPTitle'), text: t('termsIAPText') },
    { title: t('termsModifyTitle'), text: t('termsModifyText') },
    { title: t('termsTerminationTitle'), text: t('termsTerminationText') },
    { title: t('termsContactTitle'), text: t('termsContactText') },
  ];

  const headingColor = theme.isGolden ? theme.secondary : theme.text;
  const bodyColor = theme.isGolden
    ? '#EFE5C8'
    : theme.isDarkLike
      ? '#E8D3C2'
      : '#6B3D26';

  return (
    <ThemedBackground testID="terms-of-use-screen">
      <UnifiedHeader title={t('terms') || 'شروط الاستخدام'} onBack={handleBack} />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 36 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={[styles.cardHeader, { borderBottomColor: theme.border }]}>
            <FileText size={22} color={theme.isGolden ? theme.secondary : '#7656A8'} />
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: theme.text }, androidTextFix]}>
                {t('terms') || 'شروط الاستخدام'}
              </Text>
              <Text style={[styles.sub, { color: theme.textSecondary }, androidTextFix]}>
                {t('lastUpdated') || 'آخر تحديث: 2025'}
              </Text>
            </View>
          </View>

          <View style={styles.sections}>
            {sections.map((sec, idx) => (
              <View key={idx} style={styles.secBlock}>
                <Text style={[styles.secHeading, { color: headingColor }, androidTextFix]}>
                  {sec.title}
                </Text>
                <Text style={[styles.secBody, { color: bodyColor }, androidTextFix]}>
                  {sec.text}
                </Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.whatsappBtn, { backgroundColor: '#25D366' }]}
            onPress={contactViaWhatsApp}
            activeOpacity={0.8}
          >
            <MessageCircle size={18} color="#FFFFFF" />
            <Text style={styles.whatsappText}>
              {t('contactUsWhatsApp') || 'تواصل عبر واتساب'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  sections: {
    gap: 14,
  },
  secBlock: {
    gap: 4,
  },
  secHeading: {
    fontSize: 14,
    fontWeight: '800',
  },
  secBody: {
    fontSize: 13,
    lineHeight: 20,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 4,
  },
  whatsappText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});

import { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { contactViaWhatsApp } from '@/utils/globalUtils';
import { rememberDeleteAccountReturn } from '@/utils/returnPath';

type Step = 'idle' | 'confirm' | 'deleting' | 'done';

export default function DeleteAccountScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useLanguageStore();
  const { user, isLoading, signInWithGoogle, deleteAccount } = useAuthStore();
  const [step, setStep] = useState<Step>('idle');
  const [error, setError] = useState('');
  // وضع الزائر ليس حسابًا على الخادم
  const hasAccount = Boolean(user?.app_metadata?.provider);

  const goBack = () => {
    if (Platform.OS !== 'web' && router.canGoBack()) router.back();
    else router.replace('/');
  };

  const signIn = async () => {
    setError('');
    rememberDeleteAccountReturn();
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('unexpectedError'));
    }
  };

  const confirmDelete = async () => {
    setError('');
    setStep('deleting');
    try {
      await deleteAccount();
      setStep('done');
    } catch (e) {
      console.warn('[Auth] Delete account failed:', e);
      setError(t('deleteAccountFailed'));
      setStep('confirm');
    }
  };

  const button = (label: string, onPress: () => void, color: string, textColor = '#FFFFFF') => (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.button, { backgroundColor: color }]}
    >
      <Text style={[styles.buttonText, { color: textColor }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <ThemedBackground testID="delete-account-screen">
      <UnifiedHeader title={t('deleteAccount')} onBack={goBack} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 36 }]}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {step === 'done' ? (
            <>
              <Text style={[styles.text, { color: theme.text }]}>{t('deleteAccountDone')}</Text>
              {button(t('done'), () => router.replace('/'), theme.buttonBg, theme.buttonText)}
            </>
          ) : (
            <>
              <Text style={[styles.text, { color: theme.text }]}>{t('deleteAccountInfo')}</Text>
              {hasAccount && user?.email ? (
                <Text style={[styles.email, { color: theme.textSecondary }]}>{user.email}</Text>
              ) : null}
              {error ? <Text style={styles.error}>{error}</Text> : null}
              {isLoading || step === 'deleting' ? (
                <ActivityIndicator color={theme.secondary} />
              ) : !hasAccount ? (
                <>
                  <Text style={[styles.text, { color: theme.textSecondary }]}>{t('deleteAccountSignIn')}</Text>
                  {button(t('signInWithGoogle'), () => void signIn(), theme.buttonBg, theme.buttonText)}
                </>
              ) : step === 'confirm' ? (
                <>
                  <Text style={[styles.text, styles.error]}>{t('deleteAccountWarning')}</Text>
                  {button(t('deleteAccountConfirmButton'), () => void confirmDelete(), '#DC2626')}
                  {button(t('cancel'), () => setStep('idle'), 'transparent', theme.text)}
                </>
              ) : (
                button(t('deleteAccount'), () => setStep('confirm'), '#DC2626')
              )}
              {button(t('contactUs'), () => void contactViaWhatsApp(), 'transparent', theme.textSecondary)}
            </>
          )}
        </View>
      </ScrollView>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  text: { fontSize: 15, lineHeight: 25, textAlign: 'center' },
  email: { fontSize: 14, textAlign: 'center' },
  error: { color: '#EF4444', textAlign: 'center' },
  button: { borderRadius: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontSize: 15, fontWeight: '700' },
});

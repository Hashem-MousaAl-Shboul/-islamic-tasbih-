import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text } from "react-native";
import { useRouter } from "expo-router";

import { AuthShell, authStyles } from "@/components/AuthShell";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useLanguageStore } from "@/hooks/useLanguageStore";

export default function SignIn() {
  // تسجيل الدخول عبر Google مجمّد مؤقتًا — الدخول تلقائي كزائر
  const { continueAsGuest, isLoading } = useAuthStore();
  const { t } = useLanguageStore();
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleEnter = async () => {
    if (busy || isLoading) return;
    setBusy(true);
    setError("");

    try {
      await continueAsGuest();
      router.replace("/");
    } catch (err: any) {
      setError(err?.message || t("unexpectedError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <AuthShell title={t("welcomeBack")} subtitle={t("signInToContinue")}>
        {!!error && <Text style={authStyles.error}>{error}</Text>}

        <Pressable
          disabled={busy || isLoading}
          onPress={handleEnter}
          accessibilityRole="button"
          accessibilityLabel={t("continueAsGuest")}
          style={({ pressed }) => [
            authStyles.googleButton,
            {
              marginTop: 24,
              paddingVertical: 16,
              boxShadow: "0px 4px 10px rgba(212, 168, 83, 0.3)",
            },
            pressed && authStyles.googleButtonPressed,
          ]}
        >
          {busy || isLoading ? (
            <ActivityIndicator size="small" color="#1F1F1F" />
          ) : (
            <Text
              style={[
                authStyles.googleButtonText,
                { fontSize: 16, fontWeight: "700" },
              ]}
            >
              {t("continueAsGuest")}
            </Text>
          )}
        </Pressable>
      </AuthShell>
    </ScrollView>
  );
}

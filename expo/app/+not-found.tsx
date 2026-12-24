import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

const DEEP_GREEN = '#A9481C';
const GOLD = '#D9874D';
const IVORY = '#FDEFDF';
const TEXT_MUTED = '#9A7462';

export default function NotFoundScreen() {
  const theme = useTheme();
  console.log('[NotFound] Rendering 404 screen');

  return (
    <>
      <Stack.Screen options={{ title: "\u063a\u064a\u0631 \u0645\u0648\u062c\u0648\u062f" }} />
      <View style={[styles.container, { backgroundColor: theme.background }]} testID="not-found-screen">
        <View style={styles.iconCircle}>
          <Text style={styles.icon}>٤٠٤</Text>
        </View>
        <Text style={[styles.title, { color: theme.text }]}>هذه الصفحة غير موجودة</Text>
        <Text style={styles.subtitle}>الصفحة التي تبحث عنها غير متوفرة</Text>
        <Link href="/" style={styles.link} testID="not-found-home-link">
          <Text style={styles.linkText}>العودة للرئيسية</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: IVORY,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: GOLD + '18',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  icon: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: GOLD,
  },
  title: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: DEEP_GREEN,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: TEXT_MUTED,
    textAlign: 'center',
    marginBottom: 24,
  },
  link: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    backgroundColor: DEEP_GREEN,
    borderRadius: 16,
  },
  linkText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: '600' as const,
  },
});

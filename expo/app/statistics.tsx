import { useMemo } from 'react';
import {
  Alert,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import {
  Award,
  Calendar,
  CheckCircle2,
  Flame,
  RotateCcw,
  TrendingUp,
} from 'lucide-react-native';
import { UnifiedHeader } from '@/components/UnifiedHeader';
import { ThemedBackground } from '@/components/ThemedBackground';
import AdBanner from '@/components/AdBanner';
import { useTasbihStore } from '@/hooks/useTasbihStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { androidTextFix } from '@/utils/androidOptimizations';

interface DayPoint {
  date: string;
  label: string;
  fullLabel: string;
  count: number;
  completed: number;
}

export default function StatisticsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const theme = useTheme();

  const { settings, stats, dailyHistory, getTodayStats, getStreak, resetStats } =
    useTasbihStore();

  const todaySummary = getTodayStats();
  const streak = getStreak();
  const goal = Math.max(1, settings.dailyGoal || 100);
  const goalPct = Math.min(100, Math.round((stats.todayCount / goal) * 100));

  const last7Days = useMemo<DayPoint[]>(() => {
    const out: DayPoint[] = [];
    const now = new Date();
    const locale = isArabic ? 'ar-SA' : 'en-US';
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const found = dailyHistory.find((h) => h.date === iso);
      const isToday = i === 0;
      const count = found ? found.count : isToday ? stats.todayCount : 0;
      const completed = found ? found.dhikrCompleted : isToday ? todaySummary.completed : 0;

      let label = iso.slice(5);
      let fullLabel = iso;
      try {
        label = d.toLocaleDateString(locale, { weekday: 'short' });
        fullLabel = d.toLocaleDateString(locale, {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
        });
      } catch {
        // fallback
      }
      out.push({ date: iso, label, fullLabel, count, completed });
    }
    return out;
  }, [dailyHistory, stats.todayCount, todaySummary.completed, isArabic]);

  const weekSummary = useMemo(() => {
    const weekTotal = last7Days.reduce((acc, day) => acc + day.count, 0);
    const weekAverage = Math.round(weekTotal / 7);
    const peakDay = last7Days.reduce<DayPoint>(
      (best, cur) => (cur.count > best.count ? cur : best),
      last7Days[0]!
    );
    return { weekTotal, weekAverage, peakDay };
  }, [last7Days]);

  const handleBack = () => {
    try {
      if (Platform.OS !== 'web' && router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/tasbih');
      }
    } catch {
      router.replace('/(tabs)/tasbih');
    }
  };

  const handleResetStats = () => {
    Alert.alert(
      t('resetStats') || 'تصفير الإحصائيات',
      t('resetStatsConfirm') || 'هل تريد مسح سجل الإحصائيات اليومية؟',
      [
        { text: t('cancel') || 'إلغاء', style: 'cancel' },
        {
          text: t('reset') || 'تصفير',
          style: 'destructive',
          onPress: () => resetStats(),
        },
      ]
    );
  };

  const chartWidth = Math.min(Dimensions.get('window').width - 64, 520);
  const chartHeight = 160;
  const padX = 16;
  const padTop = 14;
  const padBottom = 18;
  const innerW = Math.max(100, chartWidth - padX * 2);
  const innerH = chartHeight - padTop - padBottom;
  const maxY = Math.max(goal, ...last7Days.map((d) => d.count), 10);

  const coords = last7Days.map((p, i) => {
    const x = padX + (i / Math.max(1, last7Days.length - 1)) * innerW;
    const y = padTop + innerH - (p.count / maxY) * innerH;
    return { x, y, ...p };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1]!.x.toFixed(1)} ${(
          padTop + innerH
        ).toFixed(1)} L ${coords[0]!.x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const accent = theme.isGolden ? '#F5C451' : theme.isDarkLike ? '#D9874D' : '#B4561F';

  return (
    <ThemedBackground testID="statistics-screen">
      <UnifiedHeader
        title={t('statistics') || 'الإحصائيات'}
        subtitle={t('dailyStats') || 'متابعة وردك اليومي وإنجازاتك'}
        onBack={handleBack}
        rightAction={
          <TouchableOpacity
            onPress={handleResetStats}
            style={styles.resetBtn}
            accessibilityLabel={t('resetStats') || 'تصفير الإحصائيات'}
          >
            <RotateCcw size={17} color="#EF4444" />
          </TouchableOpacity>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 36 },
        ]}
      >
        {/* Daily Goal Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.goalTop}>
            <View>
              <Text style={[styles.mutedCap, { color: theme.textSecondary }, androidTextFix]}>
                {t('dailyGoal') || 'الهدف اليومي'}
              </Text>
              <Text style={[styles.goalVal, { color: theme.text }]}>
                {stats.todayCount} / {goal}
              </Text>
            </View>
            <View
              style={[
                styles.pctBox,
                { backgroundColor: theme.primaryLight, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.pctText, { color: accent }]}>{goalPct}%</Text>
            </View>
          </View>
          <View style={[styles.track, { backgroundColor: theme.progressTrack }]}>
            <View
              style={[styles.fill, { width: `${goalPct}%`, backgroundColor: accent }]}
            />
          </View>
        </View>

        {/* 4 Summary Tiles */}
        <View style={styles.grid4}>
          <View
            style={[
              styles.tile,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <TrendingUp size={18} color={accent} />
            <Text style={[styles.tileNum, { color: theme.text }]}>{stats.todayCount}</Text>
            <Text style={[styles.tileCap, { color: theme.textSecondary }, androidTextFix]}>
              {t('today') || 'اليوم'}
            </Text>
          </View>

          <View
            style={[
              styles.tile,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Award size={18} color={theme.secondary} />
            <Text style={[styles.tileNum, { color: theme.text }]}>{stats.totalCount}</Text>
            <Text style={[styles.tileCap, { color: theme.textSecondary }, androidTextFix]}>
              {t('totalDhikr') || 'الإجمالي'}
            </Text>
          </View>

          <View
            style={[
              styles.tile,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Flame size={18} color="#F59E0B" />
            <Text style={[styles.tileNum, { color: theme.text }]}>{streak}</Text>
            <Text style={[styles.tileCap, { color: theme.textSecondary }, androidTextFix]}>
              {t('streakDays') || 'أيام متتالية'}
            </Text>
          </View>

          <View
            style={[
              styles.tile,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <CheckCircle2 size={18} color="#3777A8" />
            <Text style={[styles.tileNum, { color: theme.text }]}>
              {todaySummary.completed}
            </Text>
            <Text style={[styles.tileCap, { color: theme.textSecondary }, androidTextFix]}>
              {t('completed') || 'مكتمل'}
            </Text>
          </View>
        </View>

        {/* 7-Day Trend SVG Chart */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.chartHeader}>
            <Calendar size={16} color={theme.secondary} />
            <Text style={[styles.chartTitle, { color: theme.text }, androidTextFix]}>
              {t('dailyProgress') || 'منحنى نشاط آخر 7 أيام'}
            </Text>
          </View>

          <Svg width={chartWidth} height={chartHeight}>
            <Defs>
              <SvgLinearGradient id="statFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={accent} stopOpacity="0.34" />
                <Stop offset="1" stopColor={accent} stopOpacity="0.02" />
              </SvgLinearGradient>
            </Defs>
            {/* Horizontal guide lines */}
            {[0.25, 0.5, 0.75, 1].map((r) => {
              const gy = padTop + innerH * (1 - r);
              return (
                <Line
                  key={r}
                  x1={padX}
                  y1={gy}
                  x2={chartWidth - padX}
                  y2={gy}
                  stroke={theme.isDarkLike ? 'rgba(255,255,255,0.08)' : 'rgba(169,72,28,0.08)'}
                  strokeDasharray="4,4"
                />
              );
            })}
            {areaPath ? <Path d={areaPath} fill="url(#statFill)" /> : null}
            {linePath ? (
              <Path d={linePath} fill="none" stroke={accent} strokeWidth={2.5} />
            ) : null}
            {coords.map((pt) => (
              <Circle
                key={pt.date}
                cx={pt.x}
                cy={pt.y}
                r={4}
                fill={accent}
                stroke={theme.card}
                strokeWidth={1.5}
              />
            ))}
          </Svg>

          {/* X-axis day labels */}
          <View style={styles.xLabelsRow}>
            {coords.map((pt) => (
              <Text
                key={pt.date}
                style={[styles.xLabel, { color: theme.textSecondary }]}
              >
                {pt.label}
              </Text>
            ))}
          </View>

          {/* Week Summary */}
          <View style={[styles.weekFooter, { borderTopColor: theme.border }]}>
            <View style={styles.weekStat}>
              <Text style={[styles.weekVal, { color: theme.text }]}>
                {weekSummary.weekTotal}
              </Text>
              <Text style={[styles.weekCap, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic ? 'مجموع الأسبوع' : 'Week Total'}
              </Text>
            </View>
            <View style={styles.weekStat}>
              <Text style={[styles.weekVal, { color: theme.text }]}>
                {weekSummary.weekAverage}
              </Text>
              <Text style={[styles.weekCap, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic ? 'المعدل اليومي' : 'Daily Avg'}
              </Text>
            </View>
            <View style={styles.weekStat}>
              <Text style={[styles.weekVal, { color: theme.secondary }]}>
                {weekSummary.peakDay.count}
              </Text>
              <Text style={[styles.weekCap, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic ? 'أعلى يوم' : 'Peak Day'}
              </Text>
            </View>
          </View>
        </View>

        {/* Daily History List */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.chartTitle, { color: theme.text }, androidTextFix]}>
            {isArabic ? 'سجل الأيام السبعة' : '7-Day Breakdown'}
          </Text>
          {last7Days
            .slice()
            .reverse()
            .map((d) => (
              <View
                key={d.date}
                style={[styles.dayRow, { borderBottomColor: theme.border }]}
              >
                <Text style={[styles.dayName, { color: theme.text }, androidTextFix]}>
                  {d.fullLabel}
                </Text>
                <Text style={[styles.dayCount, { color: accent }]}>{d.count}</Text>
              </View>
            ))}
        </View>

        <AdBanner />
      </ScrollView>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  resetBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    gap: 12,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  goalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mutedCap: {
    fontSize: 12,
    fontWeight: '700',
  },
  goalVal: {
    fontSize: 24,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  pctBox: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pctText: {
    fontSize: 14,
    fontWeight: '900',
  },
  track: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 5,
  },
  grid4: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '48.4%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  tileNum: {
    fontSize: 22,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  tileCap: {
    fontSize: 12,
    fontWeight: '600',
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  xLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  xLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  weekFooter: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  weekStat: {
    alignItems: 'center',
    gap: 2,
  },
  weekVal: {
    fontSize: 16,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  weekCap: {
    fontSize: 11,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dayName: {
    fontSize: 13,
    fontWeight: '600',
  },
  dayCount: {
    fontSize: 15,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
});

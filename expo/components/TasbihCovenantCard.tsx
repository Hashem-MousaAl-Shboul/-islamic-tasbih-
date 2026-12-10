import { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Flame, Pencil, Volume2, VolumeX, Vibrate } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { androidTextFix } from '@/utils/androidOptimizations';

interface TasbihCovenantCardProps {
  todayCount: number;
  pledge: number;
  streak: number;
  isArabic?: boolean;
  onEditPledge: () => void;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  onToggleSound: () => void;
  onToggleVibration: () => void;
}

export const TasbihCovenantCard = memo(function TasbihCovenantCard({
  todayCount,
  pledge,
  streak,
  isArabic = true,
  onEditPledge,
  soundEnabled,
  vibrationEnabled,
  onToggleSound,
  onToggleVibration,
}: TasbihCovenantCardProps) {
  const theme = useTheme();
  const goal = Math.max(1, pledge);
  const pct = Math.min(100, Math.round((todayCount / goal) * 100));
  const remaining = Math.max(0, goal - todayCount);
  const isGoldLike = theme.isGolden || theme.isDarkLike;
  const accent = isGoldLike ? '#D4A853' : '#B95729';
  // قوس التقدم من الأعلى باتجاه عقارب الساعة (يبدأ من 12)
  const arcPct = pct / 100;
  const ringR = 15;
  const arc =
    arcPct <= 0
      ? ''
      : arcPct >= 1
        ? `M 22 ${22 - ringR} A ${ringR} ${ringR} 0 1 1 21.99 ${22 - ringR}`
        : (() => {
            const ang = -90 + 360 * arcPct;
            const rad = (ang * Math.PI) / 180;
            const ex = 22 + ringR * Math.cos(rad);
            const ey = 22 + ringR * Math.sin(rad);
            const large = arcPct > 0.5 ? 1 : 0;
            return `M 22 ${22 - ringR} A ${ringR} ${ringR} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
          })();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
    >
      {/* الصف الأول: العنوان + التقدم + الحلقة */}
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: theme.text }, androidTextFix]}>
            {isArabic ? 'العهد اليومي' : 'Daily Pledge'}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }, androidTextFix]}>
            {isArabic
              ? `اليوم ${todayCount} / ${goal} · الباقي ${remaining}`
              : `Today ${todayCount} / ${goal} · ${remaining} left`}
          </Text>
        </View>

        <View style={styles.ringWrap}>
          <Svg width={44} height={44}>
            <Circle cx={22} cy={22} r={15} fill="none" stroke={theme.progressTrack || 'rgba(150,150,150,0.25)'} strokeWidth={4} />
            <Path
              d={arc}
              fill="none"
              stroke={accent}
              strokeWidth={4}
              strokeLinecap="round"
            />
          </Svg>
          <Text style={[styles.ringPct, { color: accent }]}>{pct}%</Text>
        </View>
      </View>

      {/* الصف الثاني: السلسلة + الأدوات */}
      <View
        style={[
          styles.bottomRow,
          { borderTopColor: theme.border },
        ]}
      >
        <View style={styles.streakWrap}>
          <Flame size={14} color="#F59E0B" />
          <Text style={[styles.streakText, { color: theme.text }, androidTextFix]}>
            {isArabic
              ? `المُسجّل المستمر: ${streak} يوم`
              : `Continuous streak: ${streak} days`}
          </Text>
        </View>

        <View style={styles.actionsWrap}>
          <TouchableOpacity
            onPress={onToggleSound}
            style={[
              styles.miniBtn,
              soundEnabled && { backgroundColor: theme.primaryLight },
            ]}
            accessibilityLabel={isArabic ? 'الصوت' : 'Sound'}
          >
            {soundEnabled ? (
              <Volume2 size={14} color={accent} />
            ) : (
              <VolumeX size={14} color={theme.textSecondary} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onToggleVibration}
            style={[
              styles.miniBtn,
              vibrationEnabled && { backgroundColor: theme.primaryLight },
            ]}
            accessibilityLabel={isArabic ? 'الاهتزاز' : 'Vibration'}
          >
            <Vibrate size={14} color={vibrationEnabled ? accent : theme.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onEditPledge}
            style={[
              styles.pledgeBtn,
              { borderColor: accent },
            ]}
            accessibilityLabel={isArabic ? 'تعديل العهد' : 'Edit pledge'}
          >
            <Pencil size={12} color={accent} />
            <Text style={[styles.pledgeBtnText, { color: accent }, androidTextFix]}>
              {isArabic ? 'تعديل العهد' : 'Edit'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    gap: 10,
  },
  titleWrap: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: 10,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 14,
    gap: 8,
  },
  streakWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  streakText: {
    fontSize: 11,
    fontWeight: '700',
  },
  actionsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pledgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pledgeBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
});

export default TasbihCovenantCard;

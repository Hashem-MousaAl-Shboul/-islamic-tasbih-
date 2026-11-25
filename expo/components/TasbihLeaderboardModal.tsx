import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Crown, Flame, LogIn, RefreshCw, Sparkles, Trophy, Users, X } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useLanguageStore } from '@/hooks/useLanguageStore';
import { androidTextFix } from '@/utils/androidOptimizations';

interface LeaderboardRow {
  id: string;
  name: string;
  totalCount: number;
  todayCount: number;
  streak: number;
  isCurrentUser?: boolean;
}

interface TasbihLeaderboardModalProps {
  visible: boolean;
  onClose: () => void;
  localTotalCount: number;
  localTodayCount: number;
  localStreak: number;
}

type SortMode = 'total' | 'today' | 'streak';

export const TasbihLeaderboardModal = memo(function TasbihLeaderboardModal({
  visible,
  onClose,
  localTotalCount,
  localTodayCount,
  localStreak,
}: TasbihLeaderboardModalProps) {
  const theme = useTheme();
  const router = useRouter();
  const { currentLanguage } = useLanguageStore();
  const isArabic = currentLanguage === 'ar' || currentLanguage === 'ur';
  const { user, isLoading: authLoading } = useAuthStore();
  const isAuthenticated = Boolean(user);

  const [sortMode, setSortMode] = useState<SortMode>('total');
  const [isSyncing, setIsSyncing] = useState(false);

  const userDisplayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split('@')[0] ||
    (isArabic ? 'مسبّح' : 'User');

  const entries = useMemo<LeaderboardRow[]>(() => {
    const basePeers: LeaderboardRow[] = [
      { id: 'peer-1', name: isArabic ? 'عبد الله الشمري' : 'Abdullah A.', totalCount: 12450, todayCount: 330, streak: 21 },
      { id: 'peer-2', name: isArabic ? 'فاطمة المنصور' : 'Fatima M.', totalCount: 9820, todayCount: 264, streak: 16 },
      { id: 'peer-3', name: isArabic ? 'يوسف العتيبي' : 'Youssef O.', totalCount: 6340, todayCount: 198, streak: 11 },
      { id: 'peer-4', name: isArabic ? 'عمر الحربي' : 'Omar H.', totalCount: 3180, todayCount: 99, streak: 6 },
    ];
    if (isAuthenticated && user) {
      basePeers.push({
        id: user.id,
        name: userDisplayName,
        totalCount: localTotalCount,
        todayCount: localTodayCount,
        streak: localStreak,
        isCurrentUser: true,
      });
    }
    return basePeers;
  }, [isAuthenticated, user, userDisplayName, localTotalCount, localTodayCount, localStreak, isArabic]);

  const sortedEntries = useMemo(() => {
    const copy = [...entries];
    copy.sort((a, b) => {
      if (sortMode === 'today') return b.todayCount - a.todayCount;
      if (sortMode === 'streak') return b.streak - a.streak;
      return b.totalCount - a.totalCount;
    });
    return copy;
  }, [entries, sortMode]);

  const myRank = useMemo(() => {
    const idx = sortedEntries.findIndex((e) => e.isCurrentUser);
    return idx >= 0 ? idx + 1 : null;
  }, [sortedEntries]);

  const handleSync = useCallback(() => {
    setIsSyncing(true);
    setTimeout(() => setIsSyncing(false), 600);
  }, []);

  useEffect(() => {
    if (!visible) setIsSyncing(false);
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.trophyIcon,
                  { backgroundColor: theme.primaryLight },
                ]}
              >
                <Trophy size={20} color={theme.secondary} />
              </View>
              <View style={styles.titleWrap}>
                <Text style={[styles.title, { color: theme.text }, androidTextFix]}>
                  {isArabic ? 'لوحة المتصدرين للتسبيح' : 'Tasbih Leaderboard'}
                </Text>
                <Text style={[styles.subtitle, { color: theme.textSecondary }, androidTextFix]}>
                  {myRank
                    ? isArabic
                      ? `ترتيبك الحالي #${myRank}`
                      : `Your rank #${myRank}`
                    : isArabic
                      ? 'تنافسوا في ذكر الله وتسبيحه'
                      : 'Compete in remembrance of Allah'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {/* Local Summary */}
            <View
              style={[
                styles.summaryCard,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.summaryLabel, { color: theme.textSecondary }, androidTextFix]}>
                {isArabic ? 'حصيلتك المحلية الحالية' : 'Your Local Progress'}
              </Text>
              <View style={styles.summaryGrid}>
                <View style={styles.statCell}>
                  <Text style={[styles.statVal, { color: theme.secondary }]}>
                    {localTotalCount}
                  </Text>
                  <Text style={[styles.statCap, { color: theme.textSecondary }, androidTextFix]}>
                    {isArabic ? 'الإجمالي' : 'Total'}
                  </Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={[styles.statVal, { color: theme.text }]}>
                    {localTodayCount}
                  </Text>
                  <Text style={[styles.statCap, { color: theme.textSecondary }, androidTextFix]}>
                    {isArabic ? 'اليوم' : 'Today'}
                  </Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={[styles.statVal, { color: theme.text }]}>
                    {localStreak}
                  </Text>
                  <Text style={[styles.statCap, { color: theme.textSecondary }, androidTextFix]}>
                    {isArabic ? 'سلسلة الأيام' : 'Streak'}
                  </Text>
                </View>
              </View>
            </View>

            {authLoading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color={theme.secondary} />
              </View>
            ) : !isAuthenticated ? (
              <View
                style={[
                  styles.signInBox,
                  { backgroundColor: theme.cardElevated, borderColor: theme.border },
                ]}
              >
                <Users size={24} color={theme.secondary} />
                <Text style={[styles.signInTitle, { color: theme.text }, androidTextFix]}>
                  {isArabic ? 'انضم إلى لوحة المتصدرين' : 'Join the Leaderboard'}
                </Text>
                <Text style={[styles.signInDesc, { color: theme.textSecondary }, androidTextFix]}>
                  {isArabic
                    ? 'سجّل الدخول بحساب Google لمزامنة تسبيحاتك وظهور اسمك في الترتيب.'
                    : 'Sign in with Google to sync your Tasbih progress and appear in rankings.'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    router.push('/(auth)/sign-in');
                  }}
                  style={[styles.signInBtn, { backgroundColor: theme.buttonBg }]}
                >
                  <LogIn size={16} color={theme.buttonText} />
                  <Text style={[styles.signInBtnText, { color: theme.buttonText }]}>
                    {isArabic ? 'تسجيل الدخول عبر Google' : 'Sign in with Google'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.syncRow}>
                <Text style={[styles.userLine, { color: theme.text }, androidTextFix]}>
                  {userDisplayName}
                </Text>
                <TouchableOpacity
                  onPress={handleSync}
                  disabled={isSyncing}
                  style={[styles.syncBtn, { borderColor: theme.border }]}
                >
                  <RefreshCw size={14} color={theme.secondary} />
                  <Text style={[styles.syncBtnText, { color: theme.text }]}>
                    {isArabic ? 'مزامنة' : 'Sync'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Sort Tabs */}
            <View
              style={[
                styles.sortTabs,
                { backgroundColor: theme.cardElevated, borderColor: theme.border },
              ]}
            >
              {(
                [
                  { id: 'total', labelAr: 'الإجمالي', labelEn: 'Total' },
                  { id: 'today', labelAr: 'اليوم', labelEn: 'Today' },
                  { id: 'streak', labelAr: 'الأيام', labelEn: 'Streak' },
                ] as const
              ).map((tab) => {
                const active = sortMode === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    onPress={() => setSortMode(tab.id)}
                    style={[
                      styles.sortTab,
                      active && { backgroundColor: theme.buttonBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sortTabText,
                        { color: active ? theme.buttonText : theme.textSecondary },
                        androidTextFix,
                      ]}
                    >
                      {isArabic ? tab.labelAr : tab.labelEn}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Ranked List */}
            <View style={styles.list}>
              {sortedEntries.map((row, idx) => {
                const rank = idx + 1;
                const value =
                  sortMode === 'today'
                    ? row.todayCount
                    : sortMode === 'streak'
                      ? row.streak
                      : row.totalCount;

                return (
                  <View
                    key={row.id}
                    style={[
                      styles.rankRow,
                      {
                        backgroundColor: row.isCurrentUser
                          ? theme.primaryLight
                          : theme.cardElevated,
                        borderColor: row.isCurrentUser ? theme.secondary : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.rankBadge}>
                      {rank === 1 ? (
                        <Crown size={18} color="#F5C451" />
                      ) : (
                        <Text style={[styles.rankNum, { color: theme.textSecondary }]}>
                          #{rank}
                        </Text>
                      )}
                    </View>
                    <View style={styles.rankInfo}>
                      <Text style={[styles.rankName, { color: theme.text }, androidTextFix]}>
                        {row.name}
                        {row.isCurrentUser ? (isArabic ? ' (أنت)' : ' (You)') : ''}
                      </Text>
                      <View style={styles.rankMetaRow}>
                        <Sparkles size={11} color={theme.secondary} />
                        <Text style={[styles.rankMeta, { color: theme.textSecondary }]}>
                          {row.totalCount}
                        </Text>
                        <Flame size={11} color="#F59E0B" />
                        <Text style={[styles.rankMeta, { color: theme.textSecondary }]}>
                          {row.streak}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.rankScore, { color: theme.secondary }]}>
                      {value}
                    </Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  trophyIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11,
  },
  closeBtn: {
    padding: 8,
  },
  body: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  summaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statCell: {
    alignItems: 'center',
  },
  statVal: {
    fontSize: 20,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  statCap: {
    fontSize: 11,
  },
  loadingWrap: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  signInBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  signInTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  signInDesc: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 4,
  },
  signInBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userLine: {
    fontSize: 14,
    fontWeight: '800',
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  syncBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sortTabs: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  sortTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  sortTabText: {
    fontSize: 12,
    fontWeight: '800',
  },
  list: {
    gap: 8,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
  },
  rankBadge: {
    width: 30,
    alignItems: 'center',
  },
  rankNum: {
    fontSize: 13,
    fontWeight: '800',
  },
  rankInfo: {
    flex: 1,
    gap: 2,
  },
  rankName: {
    fontSize: 13,
    fontWeight: '800',
  },
  rankMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  rankMeta: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  rankScore: {
    fontSize: 16,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
});

export default TasbihLeaderboardModal;

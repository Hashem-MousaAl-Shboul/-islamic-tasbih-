import { useState, useCallback, useMemo, useEffect, useRef, createContext, useContext, createElement, type ReactNode } from 'react';
import { AppState } from 'react-native';
import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface TasbihItem {
  id: string;
  arabicText: string;
  transliteration: string;
  translation: string;
  count: number;
  targetCount: number;
  color: string;
  category: 'traditional' | 'morning' | 'evening' | 'after-prayer' | 'custom';
  isCompleted: boolean;
  completedAt?: Date;
  totalCompletions: number;
  isDeleted?: boolean;
  deletedAt?: Date;
}

export type BackgroundThemeKey =
  | 'default'
  | 'gold'
  | 'blue'
  | 'green'
  | 'purple'
  | 'teal'
  | 'rose'
  | 'warm'
  | 'cool'
  | 'dark'
  | 'custom';

import { hapticService, type HapticIntensity } from '@/utils/hapticService';

export interface DailyHistoryEntry {
  date: string;
  count: number;
  dhikrCompleted: number;
}

export interface TasbihSettings {
  theme: 'light' | 'dark' | 'system' | 'golden';
  colorTheme: 'gold' | 'blue' | 'green' | 'purple' | 'teal' | 'rose';
  backgroundTheme: BackgroundThemeKey;
  customBackgroundImage: string | null;
  vibrationEnabled: boolean;
  vibrationIntensity?: HapticIntensity;
  hapticPerCountEnabled?: boolean;
  hapticCountInterval?: number;
  soundEnabled: boolean;
  autoReset: boolean;
  showTransliteration: boolean;
  showTranslation: boolean;
  hapticFeedback: boolean;
  completionSound: boolean;
  dailyGoal: number;

  animationsEnabled: boolean;
  fontSize: 'small' | 'medium' | 'large';
  reducedMotion: boolean;

  notificationsEnabled: boolean;
  morningReminderEnabled: boolean;
  morningReminderTime: string;
  eveningReminderEnabled: boolean;
  eveningReminderTime: string;
  dailyTasbihReminderEnabled?: boolean;
  dailyTasbihReminderTime?: string;
}

interface TasbihStats {
  totalCount: number;
  todayCount: number;
  streakDays: number;
  completedSessions: number;
  favoriteItem: string;
}

interface TasbihStore {
  tasbihItems: TasbihItem[];
  settings: TasbihSettings;
  stats: TasbihStats;
  dailyHistory: DailyHistoryEntry[];
  selectedItemId: string;
  isLoading: boolean;
  addCustomTasbih: (tasbih: Omit<TasbihItem, 'id' | 'count' | 'isCompleted' | 'totalCompletions'>) => string;
  updateTasbihCount: (id: string, increment?: boolean) => void;
  updateTasbihTarget: (id: string, targetCount: number, resetCount?: boolean) => void;
  resetTasbih: (id: string) => void;
  resetAllTasbih: () => void;
  resetAllData: () => Promise<void>;
  resetStats: () => void;
  importBackupData: (data: {
    settings?: Partial<TasbihSettings>;
    tasbihItems?: TasbihItem[];
    dailyHistory?: DailyHistoryEntry[];
  }) => void;
  deleteTasbih: (id: string) => void;
  restoreTasbih: (id: string) => void;
  setSelectedItem: (id: string) => void;
  updateSettings: (settings: Partial<TasbihSettings>) => void;
  loadData: () => Promise<void>;
  saveData: () => Promise<void>;
  getSelectedItem: () => TasbihItem | undefined;
  getTodayStats: () => { completed: number; total: number; percentage: number };
  getStreak: () => number;
}

const DEFAULT_TASBIH_ITEMS: TasbihItem[] = [
  {
    id: '1',
    arabicText: 'سُبْحَانَ اللَّهِ',
    transliteration: 'Subhanallah',
    translation: 'Glory be to Allah',
    count: 0,
    targetCount: 33,
    color: '#C97A1E',
    category: 'traditional',
    isCompleted: false,
    totalCompletions: 0,
  },
  {
    id: '2',
    arabicText: 'الْحَمْدُ لِلَّهِ',
    transliteration: 'Alhamdulillah',
    translation: 'Praise be to Allah',
    count: 0,
    targetCount: 33,
    color: '#3B82F6',
    category: 'traditional',
    isCompleted: false,
    totalCompletions: 0,
  },
  {
    id: '3',
    arabicText: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translation: 'Allah is the Greatest',
    count: 0,
    targetCount: 34,
    color: '#8B5CF6',
    category: 'traditional',
    isCompleted: false,
    totalCompletions: 0,
  },
  {
    id: '4',
    arabicText: 'لَا إِلَٰهَ إِلَّا اللَّهُ',
    transliteration: 'La ilaha illallah',
    translation: 'There is no god but Allah',
    count: 0,
    targetCount: 100,
    color: '#F59E0B',
    category: 'traditional',
    isCompleted: false,
    totalCompletions: 0,
  },
  {
    id: '5',
    arabicText: 'أَسْتَغْفِرُ اللَّهَ',
    transliteration: 'Astaghfirullah',
    translation: 'I seek forgiveness from Allah',
    count: 0,
    targetCount: 100,
    color: '#EF4444',
    category: 'traditional',
    isCompleted: false,
    totalCompletions: 0,
  },
];

const DEFAULT_SETTINGS: TasbihSettings = {
  theme: 'dark',
  colorTheme: 'gold',
  backgroundTheme: 'default',
  customBackgroundImage: null,
  vibrationEnabled: true,
  vibrationIntensity: 'medium',
  hapticPerCountEnabled: true,
  hapticCountInterval: 1,
  soundEnabled: false,
  autoReset: false,
  showTransliteration: true,
  showTranslation: true,
  hapticFeedback: true,
  completionSound: true,
  dailyGoal: 300,

  animationsEnabled: true,
  fontSize: 'medium',
  reducedMotion: false,

  notificationsEnabled: false,
  morningReminderEnabled: true,
  morningReminderTime: '06:00',
  eveningReminderEnabled: true,
  eveningReminderTime: '17:00',
  dailyTasbihReminderEnabled: true,
  dailyTasbihReminderTime: '21:00',
};

const DEFAULT_STATS: TasbihStats = {
  totalCount: 0,
  todayCount: 0,
  streakDays: 0,
  completedSessions: 0,
  favoriteItem: '1',
};

const STORAGE_KEYS = {
  TASBIH_ITEMS: '@tasbih_items',
  SETTINGS: '@tasbih_settings',
  STATS: '@tasbih_stats',
  DAILY_HISTORY: '@tasbih_daily_history',
  SELECTED_ITEM: '@tasbih_selected_item',
};

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const [TasbihStoreProvider, useTasbihStore] = createContextHook<TasbihStore>(() => {
  const [tasbihItems, setTasbihItems] = useState<TasbihItem[]>(DEFAULT_TASBIH_ITEMS);
  const [settings, setSettings] = useState<TasbihSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<TasbihStats>(DEFAULT_STATS);
  const [dailyHistory, setDailyHistory] = useState<DailyHistoryEntry[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string>('1');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      
      const storedSettings = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);
      
      if (storedSettings) {
        try {
          const parsedSettings = JSON.parse(storedSettings);
          const merged = { ...DEFAULT_SETTINGS, ...parsedSettings };
          setSettings(merged);
          hapticService.setIntensity(merged.vibrationIntensity || 'medium');
        } catch (e) {
          console.error('Error parsing settings:', e);
        }
      }
      
      const [storedItems, storedStats, storedHistory, storedSelectedId] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.TASBIH_ITEMS),
        AsyncStorage.getItem(STORAGE_KEYS.STATS),
        AsyncStorage.getItem(STORAGE_KEYS.DAILY_HISTORY),
        AsyncStorage.getItem(STORAGE_KEYS.SELECTED_ITEM),
      ]);

      if (storedItems) {
        try {
          const parsedItems = JSON.parse(storedItems);
          if (parsedItems && parsedItems.length > 0) {
            setTasbihItems(parsedItems);
          }
        } catch (e) {
          console.error('Error parsing items:', e);
        }
      }

      if (storedStats) {
        try {
          const parsedStats = JSON.parse(storedStats);
          setStats({ ...DEFAULT_STATS, ...parsedStats });
        } catch (e) {
          console.error('Error parsing stats:', e);
        }
      }

      if (storedHistory) {
        try {
          const parsedHistory = JSON.parse(storedHistory);
          if (Array.isArray(parsedHistory)) {
            setDailyHistory(parsedHistory);
          }
        } catch (e) {
          console.error('Error parsing daily history:', e);
        }
      }

      if (storedSelectedId) {
        setSelectedItemId(storedSelectedId);
      }
      
      setIsLoading(false);
    } catch (error) {
      console.error('Error loading tasbih data:', error);
      setIsLoading(false);
    }
  }, []);

  const tasbihItemsRef = useRef(tasbihItems);
  const settingsRef = useRef(settings);
  const statsRef = useRef(stats);
  const dailyHistoryRef = useRef(dailyHistory);
  const selectedItemIdRef = useRef(selectedItemId);

  useEffect(() => { tasbihItemsRef.current = tasbihItems; }, [tasbihItems]);
  useEffect(() => {
    settingsRef.current = settings;
    hapticService.setIntensity(settings.vibrationIntensity || 'medium');
  }, [settings]);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  useEffect(() => { dailyHistoryRef.current = dailyHistory; }, [dailyHistory]);
  useEffect(() => { selectedItemIdRef.current = selectedItemId; }, [selectedItemId]);

  const saveData = useCallback(async () => {
    try {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.TASBIH_ITEMS, JSON.stringify(tasbihItemsRef.current)),
        AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settingsRef.current)),
        AsyncStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(statsRef.current)),
        AsyncStorage.setItem(STORAGE_KEYS.DAILY_HISTORY, JSON.stringify(dailyHistoryRef.current)),
        AsyncStorage.setItem(STORAGE_KEYS.SELECTED_ITEM, selectedItemIdRef.current),
      ]);
      console.log('[TasbihStore] Data saved successfully');
    } catch (error) {
      console.error('Error saving tasbih data:', error);
    }
  }, []);

  // الحفظ مؤجل، فنحفظ فوراً عند خروج التطبيق للخلفية حتى لا تضيع آخر التسبيحات
  const isLoadingRef = useRef<boolean>(true);
  useEffect(() => { isLoadingRef.current = isLoading; }, [isLoading]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && !isLoadingRef.current) void saveData();
    });
    return () => subscription.remove();
  }, [saveData]);

  const addCustomTasbih = useCallback((tasbih: Omit<TasbihItem, 'id' | 'count' | 'isCompleted' | 'totalCompletions'>) => {
    const newTasbih: TasbihItem = {
      ...tasbih,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      count: 0,
      isCompleted: false,
      totalCompletions: 0,
    };
    setTasbihItems(prev => [...prev, newTasbih]);
    return newTasbih.id;
  }, []);

  const updateTasbihCount = useCallback((id: string, increment: boolean = true) => {
    let didComplete = false;

    setTasbihItems(prev => {
      const newItems = prev.map(item => {
        if (item.id !== id) return item;

        const newCount = increment ? item.count + 1 : Math.max(0, item.count - 1);
        const isCompleted = newCount >= item.targetCount;
        const wasCompleted = item.isCompleted;
        const justCompleted = isCompleted && !wasCompleted;

        if (justCompleted) didComplete = true;

        return {
          ...item,
          count: newCount,
          isCompleted,
          completedAt: justCompleted ? new Date() : item.completedAt,
          totalCompletions: justCompleted ? item.totalCompletions + 1 : item.totalCompletions,
        };
      });

      return newItems;
    });

    const today = getTodayDateString();
    setStats(prevStats => {
      const canDecrement = !increment && prevStats.todayCount > 0;
      if (!increment && !canDecrement) return prevStats;

      return {
        ...prevStats,
        totalCount: increment ? prevStats.totalCount + 1 : Math.max(0, prevStats.totalCount - 1),
        todayCount: increment ? prevStats.todayCount + 1 : Math.max(0, prevStats.todayCount - 1),
        completedSessions: didComplete ? prevStats.completedSessions + 1 : prevStats.completedSessions,
      };
    });

    if (increment) {
      setDailyHistory(prev => {
        const existing = prev.find(d => d.date === today);
        const updated = existing
          ? prev.map(d =>
              d.date === today
                ? {
                    ...d,
                    count: d.count + 1,
                    dhikrCompleted: d.dhikrCompleted + (didComplete ? 1 : 0),
                  }
                : d
            )
          : [...prev, { date: today, count: 1, dhikrCompleted: didComplete ? 1 : 0 }];
        return updated.slice(-30);
      });
    }

    if (didComplete) {
      setTimeout(() => {
        const currentItems = tasbihItemsRef.current;
        const activeItems = currentItems.filter(item => !item.isDeleted);
        const currentIndex = activeItems.findIndex(item => item.id === id);

        const nextIncompleteItem = activeItems
          .slice(currentIndex + 1)
          .find(item => !item.isCompleted);

        const previousIncompleteItem = activeItems
          .slice(0, currentIndex)
          .find(item => !item.isCompleted);

        const nextItem = nextIncompleteItem || previousIncompleteItem;

        if (nextItem) {
          setSelectedItemId(nextItem.id);
        }
      }, 500);
    }
  }, []);

  const updateTasbihTarget = useCallback((id: string, targetCount: number, resetCount = false) => {
    const safeTarget = Math.max(1, Math.min(100000, Math.round(targetCount)));
    setTasbihItems(prev =>
      prev.map(item =>
        item.id === id
          ? {
              ...item,
              targetCount: safeTarget,
              ...(resetCount ? { count: 0, isCompleted: false, completedAt: undefined } : {}),
            }
          : item
      )
    );
  }, []);

  const resetTasbih = useCallback((id: string) => {
    const item = tasbihItemsRef.current.find(i => i.id === id);
    const countToRemove = item?.count ?? 0;

    setTasbihItems(prev =>
      prev.map(i =>
        i.id === id ? { ...i, count: 0, isCompleted: false, completedAt: undefined } : i
      )
    );

    if (countToRemove > 0) {
      setStats(prevStats => ({
        ...prevStats,
        todayCount: Math.max(0, prevStats.todayCount - countToRemove),
        totalCount: Math.max(0, prevStats.totalCount - countToRemove),
      }));
    }
  }, []);

  const resetAllTasbih = useCallback(() => {
    setTasbihItems(prev => 
      prev.map(item => ({
        ...item,
        count: 0,
        isCompleted: false,
        completedAt: undefined,
      }))
    );
  }, []);

  const resetAllData = useCallback(async () => {
    try {
      setTasbihItems(DEFAULT_TASBIH_ITEMS);
      setSettings(DEFAULT_SETTINGS);
      setStats(DEFAULT_STATS);
      setDailyHistory([]);
      setSelectedItemId('1');
      
      const resetSettings = {
        ...DEFAULT_SETTINGS,
        vibrationEnabled: true,
        soundEnabled: true,
        theme: 'dark' as const,
        colorTheme: 'gold' as const,
        backgroundTheme: 'default' as const,
        customBackgroundImage: null,
        animationsEnabled: true,
        fontSize: 'medium' as const,
        reducedMotion: false
      };
      
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.TASBIH_ITEMS, JSON.stringify(DEFAULT_TASBIH_ITEMS)),
        AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(resetSettings)),
        AsyncStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(DEFAULT_STATS)),
        AsyncStorage.setItem(STORAGE_KEYS.DAILY_HISTORY, JSON.stringify([])),
        AsyncStorage.setItem(STORAGE_KEYS.SELECTED_ITEM, '1'),
      ]);
    } catch (error) {
      console.error('Error resetting all data:', error);
      throw error;
    }
  }, []);

  const resetStats = useCallback(() => {
    setTasbihItems(prev => 
      prev.map(item => ({
        ...item,
        count: 0,
        isCompleted: false,
        completedAt: undefined,
        totalCompletions: 0,
      }))
    );
    setStats({
      totalCount: 0,
      todayCount: 0,
      streakDays: 0,
      completedSessions: 0,
      favoriteItem: '1',
    });
    setDailyHistory([]);
  }, []);

  const importBackupData = useCallback(
    (data: {
      settings?: Partial<TasbihSettings>;
      tasbihItems?: TasbihItem[];
      dailyHistory?: DailyHistoryEntry[];
    }) => {
      if (Array.isArray(data.tasbihItems) && data.tasbihItems.length > 0) {
        const sanitized = data.tasbihItems.filter(
          item => item && typeof item.id === 'string' && typeof item.arabicText === 'string'
        );
        if (sanitized.length > 0) {
          setTasbihItems(sanitized);
          setSelectedItemId(sanitized[0]!.id);
        }
      }
      if (data.settings && typeof data.settings === 'object') {
        setSettings(prev => ({ ...prev, ...data.settings }));
      }
      if (Array.isArray(data.dailyHistory)) {
        setDailyHistory(
          data.dailyHistory.filter(
            d => d && typeof d.date === 'string' && typeof d.count === 'number'
          )
        );
      }
    },
    []
  );

  const deleteTasbih = useCallback((id: string) => {
    setTasbihItems(prev => 
      prev.map(item => 
        item.id === id 
          ? { ...item, isDeleted: true, deletedAt: new Date() }
          : item
      )
    );
    
    if (selectedItemId === id) {
      const activeItems = tasbihItems.filter(item => !item.isDeleted && item.id !== id);
      const firstActive = activeItems[0];
      if (firstActive) {
        setSelectedItemId(firstActive.id);
      }
    }
  }, [selectedItemId, tasbihItems]);

  const restoreTasbih = useCallback((id: string) => {
    setTasbihItems(prev => 
      prev.map(item => 
        item.id === id 
          ? { ...item, isDeleted: false, deletedAt: undefined }
          : item
      )
    );
  }, []);

  const setSelectedItem = useCallback((id: string) => {
    setSelectedItemId(id);
  }, []);

  const updateSettings = useCallback((newSettings: Partial<TasbihSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  }, []);

  const getSelectedItem = useCallback(() => {
    const activeItems = tasbihItems.filter(item => !item.isDeleted);
    return activeItems.find(item => item.id === selectedItemId) || activeItems[0];
  }, [tasbihItems, selectedItemId]);

  const getTodayStats = useCallback(() => {
    const activeItems = tasbihItems.filter(item => !item.isDeleted);
    const completed = activeItems.filter(item => item.isCompleted).length;
    const total = activeItems.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percentage };
  }, [tasbihItems]);

  const getStreak = useCallback((): number => {
    if (dailyHistory.length === 0) return stats.streakDays;
    const activeDates = new Set(dailyHistory.filter(s => s.count > 0).map(s => s.date));
    let streak = 0;
    const cursor = new Date();
    const toKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!activeDates.has(toKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activeDates.has(toKey(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return Math.max(streak, stats.streakDays);
  }, [dailyHistory, stats.streakDays]);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoadedRef = useRef<boolean>(false);
  const changeCountRef = useRef<number>(0);

  useEffect(() => {
    if (isLoading) return;
    if (!hasLoadedRef.current) {
      hasLoadedRef.current = true;
      console.log('[TasbihStore] Initial load complete, skipping auto-save');
      return;
    }
    changeCountRef.current += 1;
    const thisChange = changeCountRef.current;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      if (thisChange === changeCountRef.current) {
        saveData().catch(() => {});
      }
    }, 5000);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [tasbihItems, settings, stats, dailyHistory, selectedItemId, isLoading, saveData]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return useMemo(() => ({
    tasbihItems,
    settings,
    stats,
    dailyHistory,
    selectedItemId,
    isLoading,
    addCustomTasbih,
    updateTasbihCount,
    updateTasbihTarget,
    resetTasbih,
    resetAllTasbih,
    resetAllData,
    resetStats,
    importBackupData,
    deleteTasbih,
    restoreTasbih,
    setSelectedItem,
    updateSettings,
    loadData,
    saveData,
    getSelectedItem,
    getTodayStats,
    getStreak,
  }), [
    tasbihItems,
    settings,
    stats,
    dailyHistory,
    selectedItemId,
    isLoading,
    addCustomTasbih,
    updateTasbihCount,
    updateTasbihTarget,
    resetTasbih,
    resetAllTasbih,
    resetAllData,
    resetStats,
    importBackupData,
    deleteTasbih,
    restoreTasbih,
    setSelectedItem,
    updateSettings,
    loadData,
    saveData,
    getSelectedItem,
    getTodayStats,
    getStreak,
  ]);
});

export { useTasbihStore };

type TasbihSettingsSlice = Pick<TasbihStore, 'settings' | 'updateSettings'>;

const SettingsContext = createContext<TasbihSettingsSlice | null>(null);

function SettingsBridge({ children }: { children: ReactNode }) {
  const { settings, updateSettings } = useTasbihStore();
  const value = useMemo(() => ({ settings, updateSettings }), [settings, updateSettings]);
  return createElement(SettingsContext.Provider, { value }, children);
}

export function TasbihProvider({ children }: { children: ReactNode }) {
  return createElement(TasbihStoreProvider, null, createElement(SettingsBridge, null, children));
}

/** للشاشات التي تحتاج الإعدادات فقط: لا تُعاد رسمها مع كل تسبيحة. */
export function useTasbihSettings(): TasbihSettingsSlice {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useTasbihSettings must be used inside TasbihProvider');
  return value;
}

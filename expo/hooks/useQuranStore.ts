import { useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import createContextHook from '@nkzw/create-context-hook';

const LAST_READ_KEY = 'quran_last_read';
const FONT_SIZE_KEY = 'quran_reader_font_size';
const FAVORITE_SURAHS_KEY = 'quran_favorite_surahs';
const BOOKMARKS_KEY = 'quran_ayah_bookmarks';
const DISPLAY_MODE_KEY = 'quran_reader_display_mode';

export type ReaderDisplayMode = 'verses' | 'mushaf' | 'tafsir';

export interface LastReadPosition {
  surahNumber: number;
  surahName: string;
  surahEnglishName: string;
  ayahNumber: number;
  page?: number;
  timestamp: number;
}

export interface QuranBookmark {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  page?: number;
  snippet?: string;
  timestamp: number;
}

const MIN_FONT = 18;
const MAX_FONT = 38;
const DEFAULT_FONT = 24;

export const [QuranStoreProvider, useQuranStore] = createContextHook(() => {
  const [lastRead, setLastReadState] = useState<LastReadPosition | null>(null);
  const [fontSize, setFontSizeState] = useState<number>(DEFAULT_FONT);
  const [readerDisplayMode, setReaderDisplayModeState] =
    useState<ReaderDisplayMode>('verses');
  const [favoriteSurahs, setFavoriteSurahs] = useState<number[]>([]);
  const [bookmarks, setBookmarks] = useState<QuranBookmark[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;
    const loadAll = async () => {
      try {
        const [savedLast, savedFont, savedMode, savedFavs, savedBookmarks] =
          await Promise.all([
            AsyncStorage.getItem(LAST_READ_KEY),
            AsyncStorage.getItem(FONT_SIZE_KEY),
            AsyncStorage.getItem(DISPLAY_MODE_KEY),
            AsyncStorage.getItem(FAVORITE_SURAHS_KEY),
            AsyncStorage.getItem(BOOKMARKS_KEY),
          ]);
        if (!mounted) return;
        if (savedLast) {
          setLastReadState(JSON.parse(savedLast) as LastReadPosition);
        }
        if (savedFont) {
          const n = Number(savedFont);
          if (Number.isFinite(n)) {
            setFontSizeState(Math.min(MAX_FONT, Math.max(MIN_FONT, n)));
          }
        }
        if (savedMode === 'verses' || savedMode === 'mushaf' || savedMode === 'tafsir') {
          setReaderDisplayModeState(savedMode);
        }
        if (savedFavs) {
          const arr = JSON.parse(savedFavs) as unknown[];
          if (Array.isArray(arr)) {
            setFavoriteSurahs(arr.filter((x): x is number => typeof x === 'number'));
          }
        }
        if (savedBookmarks) {
          const arr = JSON.parse(savedBookmarks) as QuranBookmark[];
          if (Array.isArray(arr)) {
            setBookmarks(arr);
          }
        }
      } catch (error) {
        console.error('[QuranStore] Error loading data:', error);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    void loadAll();
    return () => {
      mounted = false;
    };
  }, []);

  const saveLastRead = useCallback(async (position: LastReadPosition) => {
    try {
      setLastReadState(position);
      await AsyncStorage.setItem(LAST_READ_KEY, JSON.stringify(position));
    } catch (error) {
      console.error('[QuranStore] Error saving last read:', error);
    }
  }, []);

  const setLastRead = useCallback(
    (pos: LastReadPosition | null) => {
      if (!pos) {
        setLastReadState(null);
        void AsyncStorage.removeItem(LAST_READ_KEY).catch(() => {});
        return;
      }
      void saveLastRead(pos);
    },
    [saveLastRead]
  );

  const clearLastRead = useCallback(async () => {
    try {
      setLastReadState(null);
      await AsyncStorage.removeItem(LAST_READ_KEY);
    } catch (error) {
      console.error('[QuranStore] Error clearing last read:', error);
    }
  }, []);

  const setFontSize = useCallback((size: number) => {
    const clamped = Math.min(MAX_FONT, Math.max(MIN_FONT, Math.round(size)));
    setFontSizeState(clamped);
    void AsyncStorage.setItem(FONT_SIZE_KEY, String(clamped)).catch(() => {});
  }, []);

  const setReaderDisplayMode = useCallback((mode: ReaderDisplayMode) => {
    setReaderDisplayModeState(mode);
    void AsyncStorage.setItem(DISPLAY_MODE_KEY, mode).catch(() => {});
  }, []);

  const toggleFavoriteSurah = useCallback((surahNumber: number) => {
    setFavoriteSurahs((prev) => {
      const next = prev.includes(surahNumber)
        ? prev.filter((n) => n !== surahNumber)
        : [...prev, surahNumber];
      void AsyncStorage.setItem(FAVORITE_SURAHS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const toggleBookmark = useCallback(
    (bookmark: Omit<QuranBookmark, 'timestamp'>) => {
      let added = false;
      setBookmarks((prev) => {
        const exists = prev.some(
          (b) => b.surahNumber === bookmark.surahNumber && b.ayahNumber === bookmark.ayahNumber
        );
        const next = exists
          ? prev.filter(
              (b) =>
                !(
                  b.surahNumber === bookmark.surahNumber &&
                  b.ayahNumber === bookmark.ayahNumber
                )
            )
          : [{ ...bookmark, timestamp: Date.now() }, ...prev].slice(0, 60);
        added = !exists;
        void AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
      return added;
    },
    []
  );

  const isBookmarked = useCallback(
    (surahNumber: number, ayahNumber: number) =>
      bookmarks.some(
        (b) => b.surahNumber === surahNumber && b.ayahNumber === ayahNumber
      ),
    [bookmarks]
  );

  return useMemo(
    () => ({
      lastRead,
      isLoading,
      saveLastRead,
      setLastRead,
      clearLastRead,
      fontSize,
      setFontSize,
      readerDisplayMode,
      setReaderDisplayMode,
      favoriteSurahs,
      toggleFavoriteSurah,
      bookmarks,
      toggleBookmark,
      isBookmarked,
    }),
    [
      lastRead,
      isLoading,
      saveLastRead,
      setLastRead,
      clearLastRead,
      fontSize,
      setFontSize,
      readerDisplayMode,
      setReaderDisplayMode,
      favoriteSurahs,
      toggleFavoriteSurah,
      bookmarks,
      toggleBookmark,
      isBookmarked,
    ]
  );
});

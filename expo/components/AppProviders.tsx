import { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LanguageProvider } from '@/hooks/useLanguageStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { TasbihProvider } from '@/hooks/useTasbihStore';
import { FavoritesProvider } from '@/hooks/useFavoritesStore';
import { ReciterProvider } from '@/hooks/useReciterStore';
import { QuranStoreProvider } from '@/hooks/useQuranStore';
import { QuranAudioProvider } from '@/hooks/useQuranAudio';
import { CreditsProvider } from '@/hooks/useCreditsStore';
import { AdhkarCountsProvider } from '@/hooks/useAdhkarCountsStore';
import { CompassStyleProvider } from '@/hooks/useCompassStyleStore';
import { AdhanProvider } from '@/hooks/useAdhanStore';
import { queryClient } from '@/utils/queryClient';
import { AuthProvider } from '@/hooks/useAuthStore';

interface AppProvidersProps { children: ReactNode }

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <AuthProvider>
        <LanguageProvider>
          <ReciterProvider>
            <QuranStoreProvider>
              <QuranAudioProvider>
                <TasbihProvider>
                  <FavoritesProvider>
                    <ThemeProvider>
                      <CreditsProvider>
                        <AdhkarCountsProvider>
                          <CompassStyleProvider>
                            <AdhanProvider>
                              {children}
                            </AdhanProvider>
                          </CompassStyleProvider>
                        </AdhkarCountsProvider>
                      </CreditsProvider>
                    </ThemeProvider>
                  </FavoritesProvider>
                </TasbihProvider>
              </QuranAudioProvider>
            </QuranStoreProvider>
          </ReciterProvider>
        </LanguageProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

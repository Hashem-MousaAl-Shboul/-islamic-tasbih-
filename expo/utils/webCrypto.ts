import * as ExpoCrypto from 'expo-crypto';
import { Platform } from 'react-native';

// تدفق PKCE في Supabase يحتاج getRandomValues و SHA-256 من WebCrypto،
// وهما غير متوفرين في محرك الأجهزة، فنوفّرهما عبر expo-crypto.
type CryptoLike = {
  getRandomValues?: typeof ExpoCrypto.getRandomValues;
  subtle?: {
    digest: (algorithm: string, data: Uint8Array<ArrayBuffer>) => Promise<ArrayBuffer>;
  };
};

if (Platform.OS !== 'web') {
  const scope = globalThis as unknown as { crypto?: CryptoLike };
  const target: CryptoLike = scope.crypto ?? (scope.crypto = {});

  target.getRandomValues ??= ExpoCrypto.getRandomValues;
  target.subtle ??= {
    digest: (algorithm, data) => {
      if (algorithm !== 'SHA-256') {
        return Promise.reject(new Error(`Unsupported digest algorithm: ${algorithm}`));
      }
      return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, data);
    },
  };
}

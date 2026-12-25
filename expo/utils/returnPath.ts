import { Platform } from 'react-native';

const KEY = 'sabbah:return';

/** على الويب: العودة إلى صفحة حذف الحساب بعد تسجيل الدخول */
export function rememberDeleteAccountReturn() {
  if (Platform.OS === 'web') window.sessionStorage.setItem(KEY, '1');
}

export function takeReturnPath(): '/delete-account' | '/' {
  if (Platform.OS !== 'web') return '/';
  const wanted = window.sessionStorage.getItem(KEY);
  window.sessionStorage.removeItem(KEY);
  return wanted ? '/delete-account' : '/';
}

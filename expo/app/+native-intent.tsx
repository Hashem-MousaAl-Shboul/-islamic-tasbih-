interface RedirectSystemPathOptions {
  path: string;
  initial: boolean;
}

/** Preserves valid app deep links on both cold and warm launches. */
export function redirectSystemPath({ path, initial }: RedirectSystemPathOptions): string {
  if (!path) return '/';
  // رابط العودة من Google يعالجه useAuthStore؛ النص الفارغ يعني: لا تنتقل
  if (path.includes('auth/callback')) return initial ? '/' : '';
  if (path.startsWith('/')) return path;

  try {
    const url = new URL(path);
    const appPath = `${url.pathname}${url.search}${url.hash}`;
    return appPath.startsWith('/') ? appPath : `/${appPath}`;
  } catch {
    return `/${path.replace(/^\/+/, '')}`;
  }
}

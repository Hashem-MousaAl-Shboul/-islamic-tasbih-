interface RedirectSystemPathOptions {
  path: string;
  initial: boolean;
}

/**
 * Keep OAuth callbacks on a real Expo Router route.
 * The auth store processes the original URL and exchanges its code for a
 * Supabase session. Routing directly to "/" here can race that exchange and
 * send the user to the sign-in screen before the session is ready.
 */
export function redirectSystemPath({ path }: RedirectSystemPathOptions): string {
  if (!path) return '/';

  // Handle both cold-start and warm-start Google OAuth callbacks consistently.
  if (path.includes('auth/callback')) return '/auth/callback';

  if (path.startsWith('/')) return path;

  try {
    const url = new URL(path);
    const appPath = `${url.pathname}${url.search}${url.hash}`;
    return appPath.startsWith('/') ? appPath : `/${appPath}`;
  } catch {
    return `/${path.replace(/^\\/+/, '')}`;
  }
}

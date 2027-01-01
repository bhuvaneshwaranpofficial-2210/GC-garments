import { ERP_MODULE_PATHS, pathnameToErpModule } from './seoConfig';
import { getDefaultModuleForRole, isModuleAllowedForRole } from './rbac';

const BASE_ORIGIN = 'https://girirajcitygarments.com';

/**
 * Strictly validates a returnTo redirect parameter to prevent open redirects.
 * Only local, non-protocol-relative ERP application paths are accepted.
 */
export function sanitizeReturnTo(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject control characters, newlines, backslashes, protocol-relative URLs, or authority tricks
  if (
    /[\r\n\t\0\\]/.test(trimmed) ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('@') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  ) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, BASE_ORIGIN);
    if (parsed.origin !== BASE_ORIGIN) return null;
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    // Never redirect back to login itself
    if (pathname === '/staff/login') return null;
    // Must map to a legitimate ERP module route
    const targetModule = pathnameToErpModule(pathname);
    if (!targetModule) return null;
    return `${pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

/**
 * Builds the /staff/login URL with an encoded, validated returnTo query param when appropriate.
 */
export function buildStaffLoginUrl(requestedPath: string): string {
  const safePath = sanitizeReturnTo(requestedPath);
  if (!safePath) return '/staff/login';
  return `/staff/login?returnTo=${encodeURIComponent(safePath)}`;
}

/**
 * Resolves the post-login destination for an authenticated staff user while enforcing RBAC.
 */
export function resolvePostLoginDestination(
  role: string,
  search: string
): { path: string; module: string } {
  const defaultModule = getDefaultModuleForRole(role);
  const defaultPath = ERP_MODULE_PATHS[defaultModule] || '/erp/order-intake';

  try {
    const params = new URLSearchParams(search || '');
    const safeReturnTo = sanitizeReturnTo(params.get('returnTo'));
    if (safeReturnTo) {
      const parsed = new URL(safeReturnTo, BASE_ORIGIN);
      const targetModule = pathnameToErpModule(parsed.pathname);
      if (targetModule && isModuleAllowedForRole(role, targetModule as any)) {
        return { path: safeReturnTo, module: targetModule };
      }
    }
  } catch {
    // Fall back to default role route
  }

  return { path: defaultPath, module: defaultModule };
}

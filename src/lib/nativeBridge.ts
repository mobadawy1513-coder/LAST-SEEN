import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

/**
 * Initializes native Android capabilities when running inside Capacitor:
 * - StatusBar & SplashScreen styling
 * - Deep links / App Links (https://<domain>/letter/ABC123 & lastseen://letter/ABC123)
 * - Network connectivity listener
 */
export function initNativeBridge(
  onDeepLinkPath: (path: string) => void,
  onNetworkChange: (connected: boolean) => void
): () => void {
  const cleanups: (() => void)[] = [];

  if (Capacitor.isNativePlatform()) {
    void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    void StatusBar.setBackgroundColor({ color: '#06070d' }).catch(() => {});
    void SplashScreen.hide().catch(() => {});

    // Handle URLs opened from WhatsApp or external apps
    const urlListener = CapApp.addListener('appUrlOpen', ({ url }) => {
      try {
        const parsed = new URL(url);
        if (parsed.pathname && parsed.pathname !== '/') {
          onDeepLinkPath(parsed.pathname + parsed.search);
        } else if (parsed.protocol === 'lastseen:' && parsed.host === 'letter') {
          const slug = parsed.pathname.replace(/^\/+/, '');
          if (slug) onDeepLinkPath(`/letter/${slug}`);
        }
      } catch {
        // Ignore malformed URLs
      }
    });
    cleanups.push(() => {
      void urlListener.then((l) => l.remove());
    });

    // Check launch URL on cold start
    void CapApp.getLaunchUrl().then((launch) => {
      if (launch?.url) {
        try {
          const parsed = new URL(launch.url);
          if (parsed.pathname.startsWith('/letter/')) {
            onDeepLinkPath(parsed.pathname);
          }
        } catch {
          // ignore
        }
      }
    });

    // Native network listener
    void Network.getStatus().then((status) => onNetworkChange(status.connected));
    const netListener = Network.addListener('networkStatusChange', (status) => {
      onNetworkChange(status.connected);
    });
    cleanups.push(() => {
      void netListener.then((l) => l.remove());
    });
  } else if (typeof window !== 'undefined') {
    const handleOnline = () => onNetworkChange(true);
    const handleOffline = () => onNetworkChange(false);
    onNetworkChange(navigator.onLine);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    cleanups.push(() => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

/**
 * Optional local notification with explicit user permission (e.g., letter created / reminder).
 */
export async function notifyUserIfPermitted(title: string, body: string): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'granted') {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor(Date.now() % 100000),
              title,
              body,
              schedule: { at: new Date(Date.now() + 200) },
            },
          ],
        });
      }
    }
  } catch {
    // Non-critical
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      const res = await LocalNotifications.requestPermissions();
      return res.display === 'granted';
    }
    if (typeof Notification !== 'undefined') {
      const res = await Notification.requestPermission();
      return res === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

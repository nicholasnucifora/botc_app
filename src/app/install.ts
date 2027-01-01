import { create } from 'zustand';
import { thisPhone, type PhoneKind } from './keepAwake';

/** This device's answer to "Put the app on your phone": done or skipped. Never backed up. */
const KEY = 'botc.install';

/** Running as an installed app (opened from the home screen), not in a browser tab. */
export function isInstalled(): boolean {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return (
    standalone ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  );
}

/** Whether to open on "Put the app on your phone": a phone, in the browser, not answered yet. */
export function shouldOfferInstall(phone: PhoneKind, installed: boolean, answered: boolean) {
  return phone !== 'other' && !installed && !answered;
}

// Treat this as a hint only. Some chat apps use an ordinary browser user agent,
// so the manual steps also offer the same way out.
export function needsExternalBrowser(phone: PhoneKind, userAgent: string): boolean {
  return (
    /FBAN|FBAV|FB_IAB|Messenger|Instagram|;\s*wv\b|\bLine\/|TikTok/i.test(userAgent) ||
    (phone === 'apple' && /AppleWebKit/i.test(userAgent) && !/Safari\//i.test(userAgent))
  );
}

// These schemes are best effort and only ever used by an explicit tap.
// Keep a normal link available for copying when a webview blocks the handoff.
export function openBrowserLink(phone: 'apple' | 'android', url: URL) {
  if (url.protocol !== 'https:') return undefined;
  return phone === 'apple'
    ? 'x-safari-https://' + url.host + '/'
    : 'intent://' + url.host + '/#Intent;scheme=https;package=com.android.chrome;end';
}

function answered(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    // No storage (a private window): ask every time rather than never.
    return false;
  }
}

export function needsInstallPage(): boolean {
  return shouldOfferInstall(thisPhone(), isInstalled(), answered());
}

export function answerInstall(answer: 'done' | 'skipped'): void {
  try {
    localStorage.setItem(KEY, answer);
  } catch {
    // Without storage it's asked again next time: harmless.
  }
}

/** The browser's own install prompt (Chrome on Android offers one), for an Install button. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const useInstallPrompt = create<{ event: InstallPromptEvent | null }>(() => ({
  event: null,
}));

/** Call once at startup, before the browser offers it. */
export function listenForInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Our own button asks instead of the browser's banner.
    e.preventDefault();
    useInstallPrompt.setState({ event: e as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => {
    useInstallPrompt.setState({ event: null });
    answerInstall('done');
  });
}

/** Shows the browser's install prompt. True if they installed it. */
export async function promptInstall(): Promise<boolean> {
  const event = useInstallPrompt.getState().event;
  if (!event) return false;
  // Only one tap can claim a prompt. If it fails, fall back to the menu steps.
  useInstallPrompt.setState({ event: null });
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === 'accepted') answerInstall('done');
    return outcome === 'accepted';
  } catch {
    return false;
  }
}

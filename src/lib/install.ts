// Install prompt handling (Juno, DR-22): shown after the FIRST order only.
interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

export function captureInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own button after the first order
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => { deferred = null; localStorage.setItem('unify.installed', '1'); });
}

export function canPromptInstall(): boolean { return deferred !== null; }
export function onInstallAvailable(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  return outcome === 'accepted';
}

export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function isIOS(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

/** True once, right after the customer's first successful order, unless already installed or shown. */
export function shouldOfferInstallAfterOrder(): boolean {
  if (isStandalone() || localStorage.getItem('unify.installed') === '1') return false;
  if (localStorage.getItem('unify.installOffered') === '1') return false;
  localStorage.setItem('unify.installOffered', '1');
  return true;
}

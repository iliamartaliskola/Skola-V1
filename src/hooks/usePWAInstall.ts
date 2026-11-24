import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __pwaDeferredPrompt?: BeforeInstallPromptEvent | null;
    __pwaPromptManifestHref?: string | null;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__pwaDeferredPrompt || null : null,
  );
  const [promptManifestHref, setPromptManifestHref] = useState<string | null>(() =>
    typeof window !== 'undefined' ? window.__pwaPromptManifestHref || null : null,
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    const checkStandalone = () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    setIsInstalled(checkStandalone());

    if (window.__pwaDeferredPrompt && !deferredPrompt) {
      setDeferredPrompt(window.__pwaDeferredPrompt);
      setPromptManifestHref(window.__pwaPromptManifestHref || '/manifest.webmanifest');
    }

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice =
      /iphone|ipad|ipod/.test(userAgent) ||
      (userAgent.includes('macintosh') && navigator.maxTouchPoints > 1);
    const isAndroidDevice = /android/.test(userAgent);
    setIsIOS(isIOSDevice);
    setIsAndroid(isAndroidDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      const activeManifest =
        document.querySelector('link[rel="manifest"]')?.getAttribute('href') ||
        '/manifest.webmanifest';
      window.__pwaDeferredPrompt = promptEvent;
      window.__pwaPromptManifestHref = activeManifest;
      setPromptManifestHref(activeManifest);
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      window.__pwaDeferredPrompt = null;
      window.__pwaPromptManifestHref = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
      setPromptManifestHref(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [deferredPrompt]);

  const install = async () => {
    const activePrompt = deferredPrompt || window.__pwaDeferredPrompt;
    if (!activePrompt) return false;
    await activePrompt.prompt();
    const { outcome } = await activePrompt.userChoice;
    if (outcome === 'accepted') {
      window.__pwaDeferredPrompt = null;
      window.__pwaPromptManifestHref = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
      setPromptManifestHref(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt || (typeof window !== 'undefined' && window.__pwaDeferredPrompt)),
    isInstalled,
    isStandalone: isInstalled,
    isIOS,
    isAndroid,
    promptManifestHref,
    install,
  };
}

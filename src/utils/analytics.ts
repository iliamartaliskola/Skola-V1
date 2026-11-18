import firebaseAppletConfig from '../../firebase-applet-config.json';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __gaLoadedIds?: Set<string>;
  }
}

const GA_MEASUREMENT_REGEX = /^G-[A-Z0-9]{4,20}$/;

export function isValidGaMeasurementId(id: string): boolean {
  return GA_MEASUREMENT_REGEX.test(id.trim().toUpperCase());
}

export function resolveGaMeasurementId(settingsGaId?: string): string {
  const candidates = [
    settingsGaId || '',
    (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined) || '',
    firebaseAppletConfig.measurementId || '',
  ];

  for (const raw of candidates) {
    const clean = raw.trim().toUpperCase();
    if (GA_MEASUREMENT_REGEX.test(clean)) {
      return clean;
    }
  }
  return '';
}

let activeMeasurementId = '';

export function initGoogleAnalytics(measurementId: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const id = measurementId.trim().toUpperCase();
  if (!GA_MEASUREMENT_REGEX.test(id)) return false;

  activeMeasurementId = id;

  if (!window.__gaLoadedIds) {
    window.__gaLoadedIds = new Set<string>();
  }

  if (!window.dataLayer) {
    window.dataLayer = [];
  }

  if (!window.gtag) {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }

  if (!window.__gaLoadedIds.has(id)) {
    const scriptId = `ga4-script-${id}`;
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      document.head.appendChild(script);
    }

    window.gtag('js', new Date());
    window.gtag('config', id, {
      send_page_view: false,
      anonymize_ip: true,
    });
    window.__gaLoadedIds.add(id);
  }

  return true;
}

export function trackPageView(measurementId: string, pagePath: string, pageTitle: string) {
  if (!measurementId || typeof window === 'undefined' || !window.gtag) return;
  window.gtag('event', 'page_view', {
    send_to: measurementId,
    page_path: pagePath,
    page_title: pageTitle,
    page_location: window.location.href,
  });
}

export function trackAnalyticsEvent(
  measurementId: string,
  eventName: string,
  params?: Record<string, string | number | boolean>,
) {
  if (!measurementId || typeof window === 'undefined' || !window.gtag) return;
  window.gtag('event', eventName, {
    send_to: measurementId,
    ...params,
  });
}

export function trackSiteEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>,
) {
  if (!activeMeasurementId || typeof window === 'undefined' || !window.gtag) return;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (path.endsWith('/mmartveli') || window.location.hash.toLowerCase() === '#mmartveli') {
    return;
  }
  window.gtag('event', eventName, {
    send_to: activeMeasurementId,
    ...params,
  });
}

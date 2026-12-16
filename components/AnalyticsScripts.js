'use client';

import { useEffect } from 'react';

export default function AnalyticsScripts() {
  useEffect(() => {
    let cancelled = false;
    fetch('/api/public/site-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (cancelled || !cfg) return;

        // Google Search Console meta verification
        if (cfg.gscVerificationToken && !document.querySelector('meta[name="google-site-verification"]')) {
          const meta = document.createElement('meta');
          meta.name = 'google-site-verification';
          meta.content = cfg.gscVerificationToken;
          document.head.appendChild(meta);
        }

        // Google Analytics 4 (Site Kit / GA4 Measurement ID e.g. G-XXXXXXXXXX)
        if (cfg.ga4MeasurementId && /^G-[A-Z0-9]+$/i.test(cfg.ga4MeasurementId) && !document.getElementById('sov-ga4-script')) {
          const s = document.createElement('script');
          s.id = 'sov-ga4-script';
          s.async = true;
          s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.ga4MeasurementId)}`;
          document.head.appendChild(s);

          const inline = document.createElement('script');
          inline.id = 'sov-ga4-init';
          inline.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${cfg.ga4MeasurementId}');`;
          document.head.appendChild(inline);
        }

        // Cloudflare Web Analytics Beacon
        if (cfg.cloudflareBeaconToken && !document.getElementById('sov-cf-beacon')) {
          const cf = document.createElement('script');
          cf.id = 'sov-cf-beacon';
          cf.defer = true;
          cf.src = 'https://static.cloudflareinsights.com/beacon.min.js';
          cf.setAttribute('data-cf-beacon', JSON.stringify({ token: cfg.cloudflareBeaconToken }));
          document.head.appendChild(cf);
        }

        // Plausible Analytics (optional privacy-first telemetry)
        if (cfg.plausibleDomain && !document.getElementById('sov-plausible-script')) {
          const p = document.createElement('script');
          p.id = 'sov-plausible-script';
          p.defer = true;
          p.setAttribute('data-domain', cfg.plausibleDomain);
          p.src = 'https://plausible.io/js/script.js';
          document.head.appendChild(p);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}

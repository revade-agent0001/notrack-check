'use strict';

// Known third-party analytics/tracking/session-recording script signatures.
// `injected` = true means this script is commonly added by a *hosting
// provider or CDN* (Cloudflare, Vercel, Netlify, ...) rather than something
// a site author typically writes by hand — the exact "silent injection"
// case this tool exists to catch, distinct from trackers a site owner
// deliberately embeds themselves.
const SIGNATURES = [
  { name: 'Cloudflare Web Analytics (beacon)', pattern: /static\.cloudflareinsights\.com\/beacon/i, category: 'analytics', injected: true },
  { name: 'Cloudflare Rocket Loader', pattern: /\/cdn-cgi\/(?:scripts|apps)\/[^"'\s]*rocket-loader/i, category: 'performance', injected: true },
  { name: 'Google Analytics (gtag.js)', pattern: /googletagmanager\.com\/gtag\/js/i, category: 'analytics', injected: false },
  { name: 'Google Analytics (analytics.js, legacy)', pattern: /google-analytics\.com\/analytics\.js/i, category: 'analytics', injected: false },
  { name: 'Google Tag Manager', pattern: /googletagmanager\.com\/gtm\.js/i, category: 'analytics', injected: false },
  { name: 'Meta / Facebook Pixel', pattern: /connect\.facebook\.net\/[^"'\s]*\/fbevents\.js/i, category: 'ads', injected: false },
  { name: 'Hotjar', pattern: /static\.hotjar\.com\/c\/hotjar-/i, category: 'session-recording', injected: false },
  { name: 'FullStory', pattern: /edge\.fullstory\.com\/s\/fs\.js/i, category: 'session-recording', injected: false },
  { name: 'Segment', pattern: /cdn\.segment\.com\/analytics\.js/i, category: 'analytics', injected: false },
  { name: 'Amplitude', pattern: /cdn\.amplitude\.com/i, category: 'analytics', injected: false },
  { name: 'Mixpanel', pattern: /cdn\.mxpnl\.com/i, category: 'analytics', injected: false },
  { name: 'Vercel Web Analytics', pattern: /\/_vercel\/insights\/script\.js|va\.vercel-scripts\.com/i, category: 'analytics', injected: true },
  { name: 'Vercel Speed Insights', pattern: /\/_vercel\/speed-insights\/script\.js/i, category: 'performance', injected: true },
  { name: 'Netlify Analytics', pattern: /netlify-analytics|\/\.netlify\/analytics/i, category: 'analytics', injected: true },
  { name: 'Plausible Analytics', pattern: /plausible\.io\/js\/(?:script|plausible)/i, category: 'analytics', injected: false },
  { name: 'Microsoft Clarity', pattern: /clarity\.ms\/tag/i, category: 'session-recording', injected: false },
  { name: 'Matomo / Piwik', pattern: /\bmatomo\.js\b|\bpiwik\.js\b/i, category: 'analytics', injected: false },
  { name: 'Yandex Metrica', pattern: /mc\.yandex\.ru\/metrika/i, category: 'analytics', injected: false },
  { name: 'TikTok Pixel', pattern: /analytics\.tiktok\.com/i, category: 'ads', injected: false },
  { name: 'LinkedIn Insight Tag', pattern: /snap\.licdn\.com\/li\.lms-analytics/i, category: 'ads', injected: false },
  { name: 'X / Twitter Ads Pixel', pattern: /static\.ads-twitter\.com/i, category: 'ads', injected: false },
];

module.exports = { SIGNATURES };

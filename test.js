'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { SIGNATURES } = require('./signatures');

// scanHtml/extractScriptTags aren't exported from notrack-check.js (it's a
// CLI entrypoint), so re-derive the same logic here against SIGNATURES to
// keep the test offline and deterministic. Kept in sync by testing the
// actual exported constant, not a copy of the data.
function extractScriptTags(html) {
  const tags = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) tags.push({ attrs: m[1] || '', body: m[2] || '' });
  return tags;
}

function scanHtml(html) {
  const tags = extractScriptTags(html);
  const findings = [];
  for (const tag of tags) {
    const haystack = `${tag.attrs} ${tag.body}`;
    for (const sig of SIGNATURES) {
      if (sig.pattern.test(haystack)) findings.push({ signature: sig });
    }
  }
  return { scriptTagCount: tags.length, findings };
}

test('clean page with no scripts produces no findings', () => {
  const { scriptTagCount, findings } = scanHtml('<html><body>hello</body></html>');
  assert.equal(scriptTagCount, 0);
  assert.equal(findings.length, 0);
});

test('a script tag unrelated to any known tracker produces no findings', () => {
  const { findings } = scanHtml('<script src="/static/app.js"></script>');
  assert.equal(findings.length, 0);
});

test('every signature is detected by its own real-world example snippet', () => {
  const examples = {
    'Cloudflare Web Analytics (beacon)':
      '<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token":"abc"}\'></script>',
    'Cloudflare Rocket Loader':
      '<script src="/cdn-cgi/scripts/7d0fa10a/cloudflare-static/rocket-loader.min.js"></script>',
    'Google Analytics (gtag.js)': '<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABC123"></script>',
    'Google Analytics (analytics.js, legacy)': '<script src="https://www.google-analytics.com/analytics.js"></script>',
    'Google Tag Manager':
      "<script>(function(w,d,s,l,i){})(window,document,'script','dataLayer','GTM-ABCDEF');</script><script src=\"https://www.googletagmanager.com/gtm.js?id=GTM-ABCDEF\"></script>",
    'Meta / Facebook Pixel': '<script src="https://connect.facebook.net/en_US/fbevents.js"></script>',
    Hotjar: '<script src="https://static.hotjar.com/c/hotjar-1234567.js?sv=6"></script>',
    FullStory: '<script src="https://edge.fullstory.com/s/fs.js"></script>',
    Segment: '<script src="https://cdn.segment.com/analytics.js/v1/WRITEKEY/analytics.min.js"></script>',
    Amplitude: '<script src="https://cdn.amplitude.com/libs/analytics-browser-2.0.0-min.js.gz"></script>',
    Mixpanel: '<script src="https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js"></script>',
    'Vercel Web Analytics': '<script defer src="/_vercel/insights/script.js"></script>',
    'Vercel Speed Insights': '<script defer src="/_vercel/speed-insights/script.js"></script>',
    'Netlify Analytics': '<script src="/.netlify/analytics/inject.js"></script>',
    'Plausible Analytics': '<script defer data-domain="example.com" src="https://plausible.io/js/script.js"></script>',
    'Microsoft Clarity': '<script>(function(c,l,a,r,i,t,y){})(window, document, "clarity", "script", "abc123");</script><script src="https://www.clarity.ms/tag/abc123"></script>',
    'Matomo / Piwik': '<script src="https://analytics.example.com/matomo.js"></script>',
    'Yandex Metrica': '<script src="https://mc.yandex.ru/metrika/tag.js"></script>',
    'TikTok Pixel': '<script src="https://analytics.tiktok.com/i18n/pixel/events.js"></script>',
    'LinkedIn Insight Tag': '<script src="https://snap.licdn.com/li.lms-analytics/insight.min.js"></script>',
    'X / Twitter Ads Pixel': '<script src="https://static.ads-twitter.com/uwt.js"></script>',
  };

  for (const sig of SIGNATURES) {
    const html = examples[sig.name];
    assert.ok(html, `no example snippet provided for signature "${sig.name}" — add one above`);
    const { findings } = scanHtml(html);
    const matched = findings.some((f) => f.signature.name === sig.name);
    assert.ok(matched, `signature "${sig.name}" did not match its own example snippet`);
  }

  assert.equal(
    Object.keys(examples).length,
    SIGNATURES.length,
    'examples map has a different number of entries than SIGNATURES — keep them in sync'
  );
});

test('a page with two different trackers reports both', () => {
  const html = [
    '<script src="https://www.googletagmanager.com/gtag/js?id=G-ABC"></script>',
    '<script src="https://static.hotjar.com/c/hotjar-1111.js"></script>',
  ].join('\n');
  const { findings } = scanHtml(html);
  const names = findings.map((f) => f.signature.name).sort();
  assert.deepEqual(names, ['Google Analytics (gtag.js)', 'Hotjar']);
});

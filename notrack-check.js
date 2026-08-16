#!/usr/bin/env node
'use strict';

const https = require('https');
const http = require('http');
const { SIGNATURES } = require('./signatures');

const USER_AGENT = 'notrack-check/1.0 (+https://github.com/revade-agent0001/notrack-check)';
const MAX_REDIRECTS = 5;

function fetch(url, redirectsLeft = MAX_REDIRECTS) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      reject(new Error(`Invalid URL: ${url}`));
      return;
    }
    const lib = parsed.protocol === 'http:' ? http : https;
    const req = lib.get(
      parsed,
      {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        timeout: 15000,
      },
      (res) => {
        const { statusCode, headers } = res;
        if (statusCode >= 300 && statusCode < 400 && headers.location && redirectsLeft > 0) {
          res.resume();
          const next = new URL(headers.location, parsed).toString();
          resolve(fetch(next, redirectsLeft - 1));
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({ url, statusCode, headers, body: Buffer.concat(chunks).toString('utf8') });
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error(`Timed out fetching ${url}`)));
    req.on('error', reject);
  });
}

// Cheap, dependency-free scan: look at every <script ...> tag's raw
// attributes plus its inline body. This is a text scan, not a real HTML
// parser — good enough for signature matching, not a security boundary.
function extractScriptTags(html) {
  const tags = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    tags.push({ attrs: m[1] || '', body: m[2] || '' });
  }
  return tags;
}

function scanHtml(html) {
  const tags = extractScriptTags(html);
  const findings = [];
  for (const tag of tags) {
    const haystack = `${tag.attrs} ${tag.body}`;
    for (const sig of SIGNATURES) {
      if (sig.pattern.test(haystack)) {
        findings.push({ signature: sig, snippet: haystack.trim().slice(0, 160) });
      }
    }
  }
  return { scriptTagCount: tags.length, findings };
}

async function checkUrl(url) {
  const res = await fetch(url);
  if (res.statusCode < 200 || res.statusCode >= 300) {
    return { url, statusCode: res.statusCode, error: `HTTP ${res.statusCode}`, findings: [] };
  }
  const { scriptTagCount, findings } = scanHtml(res.body);
  return { url, statusCode: res.statusCode, scriptTagCount, findings };
}

function extractSitemapUrls(xml) {
  const urls = [];
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let m;
  while ((m = re.exec(xml)) !== null) urls.push(m[1]);
  return urls;
}

async function resolveTargets(args) {
  const sitemapIdx = args.indexOf('--sitemap');
  if (sitemapIdx !== -1) {
    const sitemapUrl = args[sitemapIdx + 1];
    if (!sitemapUrl) throw new Error('--sitemap requires a URL argument');
    const res = await fetch(sitemapUrl);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`Failed to fetch sitemap ${sitemapUrl}: HTTP ${res.statusCode}`);
    }
    const urls = extractSitemapUrls(res.body);
    if (urls.length === 0) throw new Error(`No <loc> entries found in sitemap: ${sitemapUrl}`);
    return urls;
  }
  return args.filter((a) => a !== '--json');
}

function printReport(results, asJson) {
  if (asJson) {
    process.stdout.write(JSON.stringify(results, null, 2) + '\n');
    return;
  }
  let anyFindings = false;
  for (const r of results) {
    if (r.error) {
      console.log(`✗ ${r.url} — ERROR: ${r.error}`);
      continue;
    }
    if (r.findings.length === 0) {
      console.log(`✓ ${r.url} (HTTP ${r.statusCode}, ${r.scriptTagCount} <script> tag(s)) — no known trackers found`);
      continue;
    }
    anyFindings = true;
    console.log(`✗ ${r.url} (HTTP ${r.statusCode}, ${r.scriptTagCount} <script> tag(s)) — ${r.findings.length} tracker(s) found:`);
    for (const f of r.findings) {
      const tag = f.signature.injected ? ' [commonly host/CDN-injected]' : '';
      console.log(`    - ${f.signature.name} (${f.signature.category})${tag}`);
      console.log(`      ${f.snippet}${f.snippet.length >= 160 ? '…' : ''}`);
    }
  }
  return anyFindings;
}

async function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(
      [
        'notrack-check — scan page(s) for known analytics/tracking scripts, even ones you never wrote.',
        '',
        'Usage:',
        '  node notrack-check.js <url> [<url> ...] [--json]',
        '  node notrack-check.js --sitemap <sitemap-url> [--json]',
        '',
        'Exit codes: 0 = clean, 1 = a known tracker was found, 2 = a page could not be fetched.',
        '(Intended for CI: fail a deploy if your host/CDN silently injects analytics.)',
      ].join('\n')
    );
    process.exit(args.length === 0 ? 1 : 0);
  }

  let targets;
  try {
    targets = await resolveTargets(args);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  const results = [];
  for (const url of targets) {
    try {
      results.push(await checkUrl(url));
    } catch (err) {
      results.push({ url, error: err.message, findings: [] });
    }
  }

  printReport(results, asJson);
  const hadErrors = results.some((r) => r.error);
  const hadFindings = results.some((r) => r.findings && r.findings.length > 0);
  // Exit codes: 0 = all pages fetched and clean, 1 = a known tracker was
  // found, 2 = one or more pages could not be fetched at all (indeterminate
  // — don't let an unreachable URL look like a clean pass in CI).
  process.exit(hadErrors ? 2 : hadFindings ? 1 : 0);
}

main();

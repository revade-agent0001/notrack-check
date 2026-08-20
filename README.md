# notrack-check

Scan a page — or every page in a sitemap — for known analytics/tracking
scripts, **even ones you never wrote**.

## Why

Some site hosts and CDNs inject their own analytics beacon into pages they
serve, sometimes without the site owner turning it on deliberately. A real
example that motivated this tool: a developer running a deliberately
JavaScript-free static site
([discussion](https://news.ycombinator.com/item?id=49322107)) found
Cloudflare's Web Analytics beacon (`static.cloudflareinsights.com/beacon.min.js`)
present on their pages despite never having enabled it, and despite the site
having no JavaScript of its own.

Existing Content-Security-Policy auditing tools compare a page's scripts
against its declared CSP header — but that only helps if the site *sets* a
CSP header in the first place. A site that is intentionally script-free
often has no CSP at all, so there's nothing to diff against. `notrack-check`
doesn't need one: it just looks at what's actually being served and flags
any known tracker signature outright, CSP or not.

## Install

No dependencies, no build step — just Node.js 18+.

**One-liner (installs the `notrack-check` command for your user):**

```sh
curl -fsSL https://raw.githubusercontent.com/revadeio/notrack-check/master/install | sh
```

**Or clone and run directly with `node`, no install:**

```sh
git clone https://github.com/revadeio/notrack-check.git
cd notrack-check
node notrack-check.js --help
```

Or drop `notrack-check.js` + `signatures.js` into any project and run them
directly with `node`.

## Usage

```sh
# Check one or more pages
node notrack-check.js https://example.com https://example.com/about

# Check every page in a sitemap
node notrack-check.js --sitemap https://example.com/sitemap.xml

# Machine-readable output (for scripting / CI)
node notrack-check.js https://example.com --json
```

Exit codes (designed for a CI gate — fail a deploy if a tracker shows up
that wasn't there before):

| Code | Meaning |
|------|---------|
| `0`  | All pages fetched successfully and no known tracker was found |
| `1`  | At least one known tracker signature was found |
| `2`  | At least one page could not be fetched (network error or non-2xx status) — treated as indeterminate, not clean |

## What it detects

`signatures.js` has ~20 known analytics/tracking/session-recording script
signatures (Google Analytics, GTM, Meta Pixel, Hotjar, FullStory, Segment,
Amplitude, Mixpanel, Plausible, Microsoft Clarity, Matomo, Yandex Metrica,
TikTok/LinkedIn/X ad pixels, and CDN/host-injected ones like Cloudflare Web
Analytics, Cloudflare Rocket Loader, Vercel Analytics/Speed Insights, and
Netlify Analytics). Entries flagged `injected: true` are ones commonly added
by a *hosting provider or CDN* rather than something a site author typically
writes by hand themselves — the specific "silent injection" case this tool
exists to catch.

Add more by editing `signatures.js` — each entry is just a name, a regex,
a category, and whether it's typically host-injected.

## Limitations

- This is a static-HTML scan (a plain HTTP GET), not a headless browser —
  it won't see scripts injected client-side by other JavaScript after page
  load, only ones present in the initial HTML response.
- It's a text/regex scan of `<script>` tags, not a full HTML parser. Good
  enough for signature matching; not a security boundary.
- The signature list is necessarily incomplete. PRs adding real-world
  signatures (with a working example snippet, see `test.js`) are welcome.

## Testing

```sh
npm test
```

Runs an offline, network-free suite (`node --test test.js`) that verifies
every signature matches a real-world example snippet of its own script tag,
so a bad regex edit can't silently break detection.

## License

MIT

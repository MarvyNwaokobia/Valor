// The public analytics dashboard, served from Valor's own domain.
//
// The dashboard is built and refreshed hourly in the Analytics repo
// (github.com/MarvyNwaokobia/Analytics, folder docs/) and published to GitHub
// Pages, but several Nigerian networks block GitHub Pages outright, so it only
// opened behind a VPN. GitHub's raw file host is not blocked, and playvalor.app
// is reachable wherever the game is, so this route fetches the same files from
// raw and serves them here. Nothing is copied into this repo: a refresh in the
// Analytics repo shows up here within the cache window below.

const SOURCE = 'https://raw.githubusercontent.com/MarvyNwaokobia/Analytics/main/docs/'
const BASE = '/stats/'
const CACHE_SECONDS = 300
// The feed is rebuilt in about 30 seconds after a run, so the page and feed get a
// short window. GitHub's raw host caches every file for 5 minutes and ignores the
// query string in its cache key, so a cache-buster does nothing there. The page and
// the feed are therefore read through GitHub's contents API, which returns the file
// as it is now. It allows 60 unauthenticated calls an hour per IP, so on a 403 or
// 429 the route falls back to raw (at most 5 minutes behind). Set GITHUB_TOKEN to
// lift the limit. Images never change, so they stay on raw.
const API = 'https://api.github.com/repos/MarvyNwaokobia/Analytics/contents/docs/'
const FEED_SECONDS = 30
const PAGE_SECONDS = 60

async function fetchUpstream(file: string, fresh: boolean): Promise<Response> {
  if (fresh) {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github.raw+json',
      'User-Agent': 'valor-stats',
    }
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
    try {
      const r = await fetch(`${API}${file}?ref=main`, { cache: 'no-store', headers })
      if (r.ok) return r
    } catch {
      // fall through to raw
    }
  }
  return fetch(SOURCE + file, { cache: 'no-store' })
}

// Always run on request. Left to Next's defaults, this handler was turned into a
// static page whose fetch cache never refreshed: it kept serving the 23 Nov 10:10
// feed long after the hourly refresh had published newer ones. Freshness is now
// owned by one layer only, the CDN, through the Cache-Control header below.
export const dynamic = 'force-dynamic'

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  json: 'application/json; charset=utf-8',
  png: 'image/png',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  svg: 'image/svg+xml',
}

// Only files the dashboard actually loads. Anything else in the repo stays private
// to it, and no path can climb out of docs/.
const ALLOWED = /^(index\.html|valor\.json|assets\/[a-zA-Z0-9._-]+\.(png|webp|jpg|svg))$/

export async function GET(_req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await ctx.params
  const file = path.length ? path.join('/') : 'index.html'
  if (!ALLOWED.test(file)) return new Response('Not found', { status: 404 })

  const isFeed = file === 'valor.json'
  const isPage = file === 'index.html'
  const upstream = await fetchUpstream(file, isFeed || isPage)
  if (!upstream.ok) return new Response('Dashboard unavailable', { status: 502 })

  const ext = file.split('.').pop() ?? ''
  const headers = {
    'Content-Type': TYPES[ext] ?? 'application/octet-stream',
    // No stale-while-revalidate on the feed or page: a reload would show the old copy first.
    'Cache-Control': isFeed
      ? `public, s-maxage=${FEED_SECONDS}`
      : isPage
        ? `public, s-maxage=${PAGE_SECONDS}`
        : `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS * 6}`,
  }

  if (ext !== 'html') return new Response(upstream.body, { headers })

  // The page loads its feed and images by relative path, which would resolve to the
  // site root here (/stats has no trailing slash). Point them at this route instead.
  // A <base> tag would also do it, but it breaks the page's in-page #section links.
  const html = (await upstream.text())
    .replaceAll("fetch('valor.json", `fetch('${BASE}valor.json`)
    .replaceAll('"assets/', `"${BASE}assets/`)
    .replaceAll('url(assets/', `url(${BASE}assets/`)
  return new Response(html, { headers })
}

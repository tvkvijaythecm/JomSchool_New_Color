const buildVersion = "campus-pro-70";
const shellFiles = ["./","assets/portal.css","assets/portal-languages.js","assets/portal-art.webp","assets/school.svg","manifest.webmanifest","campus-192.png","campus-512.png","assets/campus-entry-phone-OtwFB8CF.webp","assets/campus-entry-wide-DowIWeZo.webp","assets/campus-responsive-hero-Dl6eOOTP.webp","assets/campus-responsive-logo-Cx1S3oEf.webp","assets/daily-sales-pdf-BfVQYdIS.js","assets/html2canvas-DXTyVKaf.js","assets/index-Campus2.js","assets/campus-whatsapp.js","assets/campus-tabung.js","assets/campus-tamil-schools.js","assets/campus-tabung-jar.webp","assets/index-CARShLfj.css","assets/campus-pro.css","assets/campus-brand.css","assets/campus-login.css","assets/campus-glass.css","assets/parent-waves.svg","assets/parent-clouds.svg","assets/campus-logo.webp","assets/campus-logo-clear.webp","assets/campus-logo-wordmark-clear.webp","assets/campus-wallet-mascot.webp","assets/JomKumpul%20Campus%20Family%20Celebration.png.png","assets/campus-illustration-canteen.webp","assets/krona-one-latin-400-normal.woff2","assets/krona-one-latin-ext-400-normal.woff2","assets/caveat-latin-500-normal.woff2","assets/caveat-latin-ext-500-normal.woff2","assets/index.es-BYSoaDNf.js","assets/inter-cyrillic-ext-wght-normal-BOeWTOD4.woff2","assets/inter-cyrillic-wght-normal-DqGufNeO.woff2","assets/inter-greek-ext-wght-normal-DlzME5K_.woff2","assets/inter-greek-wght-normal-CkhJZR-_.woff2","assets/inter-latin-ext-wght-normal-DO1Apj_S.woff2","assets/inter-latin-wght-italic-DpCbqKDY.woff2","assets/inter-latin-wght-normal-Dx4kXJAl.woff2","assets/inter-vietnamese-wght-normal-CBcvBZtf.woff2","assets/jomkumpul-icon-DkFT1jVq.png","assets/jspdf.es.min-Cx6iezAM.js","assets/noto-sans-tamil-latin-ext-wght-normal-D1TiJAvN.woff2","assets/noto-sans-tamil-latin-wght-normal-Cd-SWREo.woff2","assets/noto-sans-tamil-tamil-wght-normal-iihgzMBi.woff2","assets/purify.es-BQJV6A36.js","assets/roboto-cyrillic-ext-wght-normal-BCp_3N7R.woff2","assets/roboto-cyrillic-wght-normal-fOt7epNf.woff2","assets/roboto-greek-ext-wght-normal-Bgw4czJT.woff2","assets/roboto-greek-wght-normal-DlT9XTxE.woff2","assets/roboto-latin-ext-wght-normal-DYIxWhlt.woff2","assets/roboto-latin-wght-normal-ccAYIvAh.woff2","assets/roboto-math-wght-normal-4a3xuzGk.woff2","assets/roboto-symbols-wght-normal-B7iHSfaG.woff2","assets/roboto-vietnamese-wght-normal-_f1XEJpo.woff2","assets/running-mascot-C-nffcsn.png","assets/schoolboy-mascots-DM6wHSNy.png"];
const scope = new URL(self.registration.scope)
const cachePrefix = `jomkumpul-campus:${scope.pathname}:`
const cacheName = cachePrefix + buildVersion
const precache = new Set(shellFiles.map(path => new URL(path, scope).href))

self.addEventListener('install', event => {
  self.skipWaiting()
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...precache].map(url => new Request(url, { cache: 'reload' })))))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== scope.origin) return

  if (request.mode === 'navigate') {
    if (!["/admin","/merchant","/parent"].includes(url.pathname) && url.pathname !== scope.pathname && url.pathname !== new URL('index.html', scope).pathname) return
    event.respondWith(fetch(request).catch(async () => (await caches.open(cacheName)).match(scope.href)))
  } else if (precache.has(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName)
      const cached = await cache.match(url.href, { ignoreVary: true })
      return cached ?? fetch(request)
    })())
  }
})

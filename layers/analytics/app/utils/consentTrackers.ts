import type { ConsentAppConfig, TrackerId } from './consentApps'

export interface TrackerDefinition {
  id: TrackerId
  cookiePatterns: RegExp[]
  /** Injects the tracker script. Idempotent: does nothing if already injected. */
  load(config: ConsentAppConfig, doc?: Document): void
}

type TrackerWindow = Record<string, unknown>

function scriptId(id: TrackerId): string {
  return `consent-tracker-${id}`
}

function injectScript(doc: Document, id: TrackerId, src: string): void {
  const script = doc.createElement('script')
  script.id = scriptId(id)
  script.src = src
  script.async = true
  doc.head.appendChild(script)
}

function loadGa4(config: ConsentAppConfig, doc: Document = document): void {
  const measurementId = config.trackers.ga4?.measurementId
  if (!measurementId || doc.getElementById(scriptId('ga4'))) return

  const win = doc.defaultView as unknown as TrackerWindow
  const dataLayer = (win.dataLayer as unknown[] | undefined) ?? []
  win.dataLayer = dataLayer
  // gtag.js only understands the `arguments` object, not plain arrays.
  function gtag(..._args: unknown[]): void {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments)
  }
  win.gtag = gtag
  gtag('js', new Date())
  gtag('config', measurementId)

  injectScript(doc, 'ga4', `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`)
}

function loadHotjar(config: ConsentAppConfig, doc: Document = document): void {
  const siteId = config.trackers.hotjar?.siteId
  if (!Number.isInteger(siteId) || doc.getElementById(scriptId('hotjar'))) return

  const win = doc.defaultView as unknown as TrackerWindow
  const queue: unknown[] = []
  win.hj = win.hj ?? ((...args: unknown[]) => queue.push(args))
  win._hjSettings = { hjid: siteId, hjsv: 6 }

  injectScript(doc, 'hotjar', `https://static.hotjar.com/c/hotjar-${siteId}.js?sv=6`)
}

export const consentTrackers: Record<TrackerId, TrackerDefinition> = {
  ga4: { id: 'ga4', cookiePatterns: [/^_ga$/, /^_ga_/], load: loadGa4 },
  hotjar: { id: 'hotjar', cookiePatterns: [/^_hj/], load: loadHotjar },
}

/** 'www.shop.example.com' → itself and every parent domain (GA writes on the top-level one). */
export function domainCandidates(hostname: string): string[] {
  const labels = hostname.split('.')
  if (labels.length < 2) return [hostname]
  return labels.slice(0, -1).map((_, i) => labels.slice(i).join('.'))
}

export function deleteTrackerCookies(patterns: RegExp[], doc: Document = document): void {
  const names = doc.cookie
    .split(';')
    .map(part => part.split('=')[0]!.trim())
    .filter(name => name && patterns.some(p => p.test(name)))
  const domains = domainCandidates(doc.location.hostname)

  for (const name of names) {
    doc.cookie = `${name}=; Max-Age=0; path=/`
    for (const domain of domains)
      doc.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`
  }
}

export interface ConsentPlan {
  load: TrackerId[]
  clear: TrackerId[]
  reload: boolean
}

/**
 * What to do for the current choices. Cookies of non-consented trackers are cleared on every
 * run, not only on revocation: a script still running while the page unloads can rewrite them.
 */
export function planConsent(
  trackerIds: readonly TrackerId[],
  choices: Partial<Record<TrackerId, boolean>> | undefined,
  loaded: ReadonlySet<TrackerId>,
): ConsentPlan {
  const load = trackerIds.filter(id => choices?.[id] === true)
  const clear = trackerIds.filter(id => choices?.[id] !== true)
  return { load, clear, reload: clear.some(id => loaded.has(id)) }
}

/** Trackers already injected in this page. Read from the DOM so it survives component remounts. */
export function loadedTrackers(trackerIds: readonly TrackerId[], doc: Document = document): Set<TrackerId> {
  return new Set(trackerIds.filter(id => doc.getElementById(scriptId(id)) !== null))
}

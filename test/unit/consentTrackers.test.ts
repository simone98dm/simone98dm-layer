import { describe, it, expect } from 'vitest'
import { consentTrackers, domainCandidates, loadedTrackers, planConsent } from '../../layers/analytics/app/utils/consentTrackers'
import type { ConsentAppConfig } from '../../layers/analytics/app/utils/consentApps'

interface FakeElement { id: string, src: string, async: boolean, text: string }

// Minimal Document stand-in: no DOM library is installed in this repo.
function fakeDocument() {
  const appended: FakeElement[] = []
  const win: Record<string, unknown> = {}
  const doc = {
    appended,
    defaultView: win,
    getElementById: (id: string) => appended.find(el => el.id === id) ?? null,
    createElement: (): FakeElement => ({ id: '', src: '', async: false, text: '' }),
    head: { appendChild: (el: FakeElement) => appended.push(el) },
  }
  return { doc: doc as unknown as Document, appended, win }
}

describe('domainCandidates', () => {
  it('lists the hostname and every parent domain', () => {
    expect(domainCandidates('www.shop.example.com')).toEqual(['www.shop.example.com', 'shop.example.com', 'example.com'])
  })

  it('keeps single-label hosts as they are', () => {
    expect(domainCandidates('localhost')).toEqual(['localhost'])
  })
})

describe('cookie patterns', () => {
  const matches = (id: 'ga4' | 'hotjar', name: string) =>
    consentTrackers[id].cookiePatterns.some(p => p.test(name))

  it('match only their tracker', () => {
    expect(matches('ga4', '_ga')).toBe(true)
    expect(matches('ga4', '_ga_ABC123')).toBe(true)
    expect(matches('ga4', '_gat_other')).toBe(false)
    expect(matches('hotjar', '_hjSessionUser_1')).toBe(true)
    expect(matches('hotjar', '_ga')).toBe(false)
  })
})

describe('tracker loading', () => {
  const cfg: ConsentAppConfig = {
    privacyPolicyUrl: '/p',
    consentVersion: 1,
    trackers: { ga4: { measurementId: 'G-TEST' }, hotjar: { siteId: 42 } },
  }

  it('loadTracker is idempotent', () => {
    const { doc, appended } = fakeDocument()

    consentTrackers.ga4.load(cfg, doc)
    consentTrackers.ga4.load(cfg, doc)

    expect(appended.filter(el => el.id === 'consent-tracker-ga4')).toHaveLength(1)
    expect(appended[0]!.src).toContain('id=G-TEST')
  })

  it('configures gtag on the window', () => {
    const { doc, win } = fakeDocument()

    consentTrackers.ga4.load(cfg, doc)

    expect(win.dataLayer).toEqual([
      expect.objectContaining({ 0: 'js' }),
      expect.objectContaining({ 0: 'config', 1: 'G-TEST' }),
    ])
  })

  it('loads the Hotjar script for the configured site id', () => {
    const { doc, appended } = fakeDocument()

    consentTrackers.hotjar.load(cfg, doc)

    expect(appended[0]!.id).toBe('consent-tracker-hotjar')
    expect(appended[0]!.src).toBe('https://static.hotjar.com/c/hotjar-42.js?sv=6')
  })
})

describe('planConsent', () => {
  const ids: ('ga4' | 'hotjar')[] = ['ga4', 'hotjar']

  it('loads accepted trackers and clears cookies of the others', () => {
    expect(planConsent(ids, { ga4: true, hotjar: false }, new Set()))
      .toEqual({ load: ['ga4'], clear: ['hotjar'], reload: false })
  })

  it('clears every tracker when there is no consent yet', () => {
    expect(planConsent(ids, undefined, new Set()))
      .toEqual({ load: [], clear: ['ga4', 'hotjar'], reload: false })
  })

  it('reloads when a tracker already loaded on this page is revoked', () => {
    expect(planConsent(ids, { ga4: false, hotjar: false }, new Set(['ga4'] as const)))
      .toEqual({ load: [], clear: ['ga4', 'hotjar'], reload: true })
  })
})

describe('loadedTrackers', () => {
  it('reads injected trackers from the document, so a remounted manager still sees them', () => {
    const { doc } = fakeDocument()
    consentTrackers.ga4.load({ privacyPolicyUrl: '/p', consentVersion: 1, trackers: { ga4: { measurementId: 'G-TEST' } } }, doc)

    expect([...loadedTrackers(['ga4', 'hotjar'], doc)]).toEqual(['ga4'])
  })
})

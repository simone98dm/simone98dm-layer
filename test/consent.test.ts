import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { setup, $fetch } from '@nuxt/test-utils/e2e'

function consentCookie(record: object): string {
  return `sdm_consent_playground=${encodeURIComponent(JSON.stringify(record))}`
}

describe('ConsentManager', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('./fixtures/basic', import.meta.url)),
  })

  it('server-renders the banner and no tracker script without consent', async () => {
    const html = await $fetch('/')

    expect(html).toContain('class="consent-banner"')
    expect(html).not.toMatch(/googletagmanager|hotjar\.com/)
  })

  it('hides the banner when a valid consent cookie exists', async () => {
    const cookie = consentCookie({ v: 1, ts: new Date().toISOString(), choices: { ga4: false, hotjar: false } })

    const html = await $fetch('/', { headers: { cookie } })

    expect(html).not.toContain('class="consent-banner"')
  })

  it('shows the banner again for a stale consent version', async () => {
    const cookie = consentCookie({ v: 0, ts: new Date().toISOString(), choices: { ga4: false, hotjar: false } })

    const html = await $fetch('/', { headers: { cookie } })

    expect(html).toContain('class="consent-banner"')
  })

  it('renders nothing for unknown app', async () => {
    const html = await $fetch('/unknown')

    expect(html).not.toContain('consent-banner')
  })

  it('server-renders the closed preferences dialog with switches off by default', async () => {
    const html = await $fetch('/')
    const dialog = html.match(/<dialog class="consent-modal"[\s\S]*?<\/dialog>/)?.[0] ?? ''
    const input = (id: string) => dialog.match(new RegExp(`<input[^>]*id="consent-${id}"[^>]*>`))?.[0] ?? ''

    expect(dialog).not.toBe('')
    expect(dialog).not.toMatch(/<dialog[^>]*\sopen/)
    expect(input('necessary')).toMatch(/checked/)
    expect(input('necessary')).toMatch(/disabled/)
    for (const id of ['ga4', 'hotjar']) {
      expect(input(id)).toMatch(/role="switch"/)
      expect(input(id)).not.toMatch(/checked/)
    }
  })
})

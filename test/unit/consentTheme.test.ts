import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import * as sass from 'sass'

const assetsDir = fileURLToPath(new URL('../../layers/analytics/assets', import.meta.url))
const compile = (tokens: string) =>
  sass.compileString(
    `@use 'consent-theme' as consent; :root { @include consent.theme(${tokens}); }`,
    { loadPaths: [assetsDir] },
  ).css

describe('consent theme mixin', () => {
  it('emits custom properties for known tokens', () => {
    expect(compile('(primary: #c00, radius: 4px)')).toMatch(/--consent-primary: #c00;[\s\S]*--consent-radius: 4px;/)
  })

  it('accepts every documented token', () => {
    const tokens = ['bg', 'fg', 'muted', 'primary', 'primary-fg', 'border', 'radius', 'font', 'shadow', 'z-index', 'backdrop']
    const css = compile(`(${tokens.map(t => `${t}: 1`).join(', ')})`)

    for (const token of tokens)
      expect(css).toContain(`--consent-${token}: 1;`)
  })

  it('fails the build on unknown tokens', () => {
    expect(() => compile('(primry: #c00)')).toThrow(/unknown token "primry"/)
  })
})

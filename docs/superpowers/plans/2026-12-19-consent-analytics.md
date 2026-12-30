# Consenso cookie e analytics — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sotto-layer `layers/analytics` con `<ConsentManager app="…" />`: banner, modale preferenze, caricamento GA4/Hotjar solo dopo il consenso, tema via variabili CSS + mixin SCSS, testi it/en.

**Architecture:** Il layer principale estende `./layers/analytics`. Funzioni pure in `app/utils/` (registro, record del consenso, tracker, testi) testate con Vitest. Lo stato condiviso sta in `useConsent()` (`useState` + `useCookie`, quindi il server sa già se mostrare il banner). I componenti si limitano a mostrare lo stato e chiamare l'API del composable.

**Tech Stack:** Nuxt 4, Vue 3 `<script setup lang="ts">`, SCSS scoped, Vitest + `@nuxt/test-utils/e2e`. Nessuna nuova dipendenza.

**Spec:** `docs/superpowers/specs/2026-12-19-consent-analytics-design.md`

## Global Constraints

- Nessuna richiesta a `googletagmanager.com` / `hotjar.com` prima del consenso esplicito.
- "Rifiuta" e "Accetta" con lo stesso peso visivo; X del banner = rifiuta; interruttori del modale spenti di default.
- Cookie `sdm_consent_<app>`, `maxAge` 182 giorni (`60 * 60 * 24 * 182`), `sameSite: 'lax'`, `path: '/'`.
- Valore cookie: `{ v: number, ts: string /* ISO */, choices: Record<TrackerId, boolean> }`.
- Lingua: prop `locale` → `defaultLocale` del registro → `'it'`. Niente rilevamento dal browser.
- Stili: SCSS scoped, ogni valore via `var(--consent-<token>, <default>)`; token: `bg`, `fg`, `muted`, `primary`, `primary-fg`, `border`, `radius`, `font`, `shadow`, `z-index`, `backdrop`.
- I file in `app/utils/` non usano auto-import Nuxt, così si possono testare con Vitest puro.
- Stile del codice: quella del repo (`@nuxt/eslint-config` stylistic: apici singoli, niente `;`). `npx eslint .` deve passare.
- Il test esistente `auto-imports AppFooter…` fallisce già oggi (aspetta `©`): non è compito di questo piano, va lasciato così.

## Review Focus

1. Cookie manomesso, JSON rotto o di un'altra app → trattato come "nessun consenso": banner visibile, nessun tracker caricato. *(Task 1, test `rejects malformed records`)*
2. Tracker aggiunto all'app o `consentVersion` incrementata → il vecchio consenso non vale più e il banner ricompare. *(Task 1, test `rejects records with stale version or tracker keys`)*
3. Revoca su un sottodominio (`www.shop.example.com`) → vanno cancellati anche i cookie GA scritti sul dominio padre. *(Task 2, test `domainCandidates`)*
4. `app` non presente nel registro → nessun banner, `console.error`, nessun crash della pagina. *(Task 3, test e2e `renders nothing for unknown app`)*
5. Salvataggio ripetuto con le stesse scelte → lo script non viene iniettato due volte. *(Task 2: `load` è idempotente tramite `id` sullo `<script>`; test `loadTracker is idempotent`)*

---

### Task 1: Sotto-layer, registro app, record del consenso

**Files:**
- Create: `layers/analytics/nuxt.config.ts` — `export default defineNuxtConfig({})`
- Create: `layers/analytics/app/utils/consentApps.ts`
- Create: `layers/analytics/app/utils/consentRecord.ts`
- Modify: `nuxt.config.ts` — aggiungere `extends: ['./layers/analytics']`
- Modify: `package.json` — aggiungere `"layers"` a `files`
- Test: `test/unit/consentRecord.test.ts`

**Interfaces:**
- Produces (`consentApps.ts`):
  - `type TrackerId = 'ga4' | 'hotjar'`
  - `interface ConsentAppConfig { privacyPolicyUrl: string; defaultLocale?: 'it' | 'en'; consentVersion: number; trackers: { ga4?: { measurementId: string }; hotjar?: { siteId: number } } }`
  - `const consentApps` (`satisfies Record<string, ConsentAppConfig>`) con la voce `playground`: `{ privacyPolicyUrl: '/privacy', consentVersion: 1, trackers: { ga4: { measurementId: 'G-PLAYGROUND' }, hotjar: { siteId: 1 } } }`
  - `getConsentApp(name: string): ConsentAppConfig | undefined`
  - `trackerIdsOf(config: ConsentAppConfig): TrackerId[]`: chiavi di `trackers`, nell'ordine `['ga4', 'hotjar']`
- Produces (`consentRecord.ts`):
  - `interface ConsentRecord { v: number; ts: string; choices: Partial<Record<TrackerId, boolean>> }`
  - `const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 182`
  - `consentCookieName(app: string): string` → `` `sdm_consent_${app}` ``
  - `createConsentRecord(version: number, choices: Partial<Record<TrackerId, boolean>>, now?: Date): ConsentRecord`
  - `parseConsentRecord(raw: unknown, expected: { version: number, trackerIds: TrackerId[] }, now?: Date): ConsentRecord | null`. Accetta sia una stringa JSON sia un oggetto già parsato, perché `useCookie` fa il parse JSON da solo.

- [ ] **Step 1: Scrivere i test che falliscono** in `test/unit/consentRecord.test.ts`:

```ts
const expected = { version: 2, trackerIds: ['ga4', 'hotjar'] as const }
const now = new Date('2026-12-19T10:00:00Z')
const valid = { v: 2, ts: '2026-12-01T10:00:00Z', choices: { ga4: true, hotjar: false } }

it('accepts a valid record as object or JSON string', () => {
  expect(parseConsentRecord(valid, expected, now)).toEqual(valid)
  expect(parseConsentRecord(JSON.stringify(valid), expected, now)).toEqual(valid)
})
it('rejects malformed records', () => {
  for (const raw of [undefined, null, '', '{', 'null', 42, [], { v: 2 }, { ...valid, ts: 'nope' },
    { ...valid, choices: { ga4: 'yes', hotjar: false } }])
    expect(parseConsentRecord(raw, expected, now)).toBeNull()
})
it('rejects records with stale version or tracker keys', () => {
  expect(parseConsentRecord({ ...valid, v: 1 }, expected, now)).toBeNull()
  expect(parseConsentRecord({ ...valid, choices: { ga4: true } }, expected, now)).toBeNull()
  expect(parseConsentRecord({ ...valid, choices: { ...valid.choices, clarity: true } }, expected, now)).toBeNull()
})
it('rejects records older than 182 days or dated in the future', () => {
  expect(parseConsentRecord({ ...valid, ts: '2026-06-19T09:00:00Z' }, expected, now)).toBeNull()
  expect(parseConsentRecord({ ...valid, ts: '2027-01-01T00:00:00Z' }, expected, now)).toBeNull()
})
it('createConsentRecord round-trips through parseConsentRecord', () => {
  const r = createConsentRecord(2, { ga4: false, hotjar: true }, now)
  expect(r).toEqual({ v: 2, ts: now.toISOString(), choices: { ga4: false, hotjar: true } })
  expect(parseConsentRecord(r, expected, now)).toEqual(r)
})
it('trackerIdsOf lists configured trackers in fixed order', () => {
  expect(trackerIdsOf({ privacyPolicyUrl: '/p', consentVersion: 1, trackers: { hotjar: { siteId: 1 }, ga4: { measurementId: 'G-X' } } }))
    .toEqual(['ga4', 'hotjar'])
})
```

- [ ] **Step 2: Eseguire** `npx vitest run test/unit/consentRecord.test.ts` → FAIL (moduli mancanti).
- [ ] **Step 3: Implementare** `consentApps.ts` e `consentRecord.ts` secondo le interfacce. Le chiavi di `choices` devono essere esattamente `trackerIds`, ciascuna booleana.
- [ ] **Step 4: Eseguire** `npx vitest run` → i nuovi test passano, gli e2e restano invariati (2 su 3: quello sul `©` fallisce già da prima).
- [ ] **Step 5: Commit** `feat(analytics): add consent sub-layer, app registry and consent record`

---

### Task 2: Testi it/en e definizioni dei tracker

**Files:**
- Create: `layers/analytics/app/utils/consentMessages.ts`
- Create: `layers/analytics/app/utils/consentTrackers.ts`
- Test: `test/unit/consentMessages.test.ts`, `test/unit/consentTrackers.test.ts` (né happy-dom né jsdom sono installati e non li aggiungiamo: i test che toccano il DOM passano a `load` un finto `Document` minimo con `getElementById`, `createElement`, `head.appendChild` e `defaultView`)

**Interfaces:**
- Consumes: `TrackerId`, `ConsentAppConfig` (Task 1)
- Produces (`consentMessages.ts`):
  - `type ConsentLocale = 'it' | 'en'`
  - `interface ConsentMessages { banner: { text: string; accept: string; reject: string; customize: string; close: string; privacy: string }; modal: { title: string; intro: string; necessaryTitle: string; necessaryText: string; alwaysOn: string; acceptAll: string; rejectAll: string; save: string; close: string; provider: string; retention: string }; trackers: Record<TrackerId, { name: string; provider: string; purpose: string; retention: string }> }`
  - `const consentMessages: Record<ConsentLocale, ConsentMessages>`
- Produces (`consentTrackers.ts`):
  - `interface TrackerDefinition { id: TrackerId; cookiePatterns: RegExp[]; load(config: ConsentAppConfig, doc?: Document): void }` (`doc` di default `document`; `window` si legge da `doc.defaultView`)
  - `const consentTrackers: Record<TrackerId, TrackerDefinition>`. GA4: script `https://www.googletagmanager.com/gtag/js?id=<id>`, poi `window.dataLayer`, `gtag('js', new Date())`, `gtag('config', id)`; cookie `/^_ga$/`, `/^_ga_/`. Hotjar: snippet standard `https://static.hotjar.com/c/hotjar-<siteId>.js?sv=6`; cookie `/^_hj/`.
  - Ogni `load` mette `id="consent-tracker-<id>"` sullo script e non fa nulla se quell'id esiste già.
  - `domainCandidates(hostname: string): string[]`
  - `deleteTrackerCookies(patterns: RegExp[], doc?: Document): void`: per ogni cookie che corrisponde, imposta la scadenza nel passato su ogni dominio di `domainCandidates(location.hostname)` e anche senza `domain`.

- [ ] **Step 1: Scrivere i test che falliscono**:

```ts
// consentMessages.test.ts — deep key equality
const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) =>
  typeof v === 'object' ? keys(v).map(s => `${k}.${s}`) : [k]).sort()
it('it and en define the same keys, all non-empty', () => {
  expect(keys(consentMessages.en)).toEqual(keys(consentMessages.it))
  // ogni foglia è una stringa con trim().length > 0
})

// consentTrackers.test.ts
it('domainCandidates', () => {
  expect(domainCandidates('www.shop.example.com')).toEqual(['www.shop.example.com', 'shop.example.com', 'example.com'])
  expect(domainCandidates('localhost')).toEqual(['localhost'])
})
it('cookie patterns match only their tracker', () => {
  expect(consentTrackers.ga4.cookiePatterns.some(p => p.test('_ga_ABC123'))).toBe(true)
  expect(consentTrackers.ga4.cookiePatterns.some(p => p.test('_gat_other'))).toBe(false)
  expect(consentTrackers.hotjar.cookiePatterns.some(p => p.test('_hjSessionUser_1'))).toBe(true)
})
it('loadTracker is idempotent', () => {
  const cfg = { privacyPolicyUrl: '/p', consentVersion: 1, trackers: { ga4: { measurementId: 'G-TEST' } } }
  const doc = fakeDocument() // helper locale al test: registra gli script aggiunti a head
  consentTrackers.ga4.load(cfg, doc); consentTrackers.ga4.load(cfg, doc)
  expect(doc.appended.filter(el => el.id === 'consent-tracker-ga4')).toHaveLength(1)
  expect(doc.appended[0].src).toContain('id=G-TEST')
})
```

- [ ] **Step 2: Eseguire** `npx vitest run test/unit` → FAIL.
- [ ] **Step 3: Implementare** i due file. I testi devono essere brevi, chiari, con il "tu" in italiano. `retention` per tracker: GA4 "fino a 2 anni" / "up to 2 years", Hotjar "fino a 1 anno" / "up to 1 year".
- [ ] **Step 4: Eseguire** `npx vitest run test/unit` → PASS.
- [ ] **Step 5: Commit** `feat(analytics): add consent messages and tracker definitions`

---

### Task 3: `useConsent`, `ConsentManager`, `ConsentBanner`

**Files:**
- Create: `layers/analytics/app/composables/useConsent.ts`
- Create: `layers/analytics/app/components/ConsentManager.vue`
- Create: `layers/analytics/app/components/ConsentBanner.vue`
- Modify: `test/fixtures/basic/app/app.vue` — aggiungere `<ConsentManager app="playground" />`
- Create: `test/fixtures/basic/app/pages/unknown.vue` + `test/fixtures/basic/app/pages/index.vue` (spostare lì il contenuto di `app.vue`, che diventa `<NuxtPage />`), con `unknown.vue` = `<ConsentManager app="does-not-exist" />`
- Modify: `playground/app/app.vue` — aggiungere `<ConsentManager app="playground" />`
- Test: `test/consent.test.ts` (e2e, `setup` sulla stessa fixture `basic`)

**Interfaces:**
- Consumes: Task 1 e Task 2
- Produces (`useConsent.ts`):
  - `useConsent(): { app: Ref<string | null>; config: ComputedRef<ConsentAppConfig | undefined>; record: ComputedRef<ConsentRecord | null>; needsBanner: ComputedRef<boolean>; isPreferencesOpen: Ref<boolean>; openPreferences(): void; closePreferences(): void; acceptAll(): void; rejectAll(): void; save(choices: Partial<Record<TrackerId, boolean>>): void; hasConsent(id: TrackerId): boolean }`
  - L'app attiva sta in `useState<string | null>('consent:app')`, valorizzata da `ConsentManager`; così un footer può chiamare `useConsent().openPreferences()` senza conoscere l'app.
  - Il cookie si legge e si scrive con `useCookie(consentCookieName(app), { maxAge: CONSENT_MAX_AGE_SECONDS, sameSite: 'lax', path: '/' })`; `record` = `parseConsentRecord(cookie.value, …)`.
  - `acceptAll`, `rejectAll` e `save` scrivono il cookie e chiudono le preferenze.
- Produces (`ConsentManager.vue`): props `{ app: string; locale?: ConsentLocale }`. Se l'app è sconosciuta: `console.error` con le app valide e nessun render. Lato client osserva `record`: carica i tracker accettati; se un tracker che era accettato in questa sessione, o al caricamento della pagina, risulta rifiutato, chiama `deleteTrackerCookies` e `location.reload()`. Fa da radice `.consent` per banner e modale.
- Produces (`ConsentBanner.vue`): props `{ messages: ConsentMessages['banner']; privacyPolicyUrl: string }`, emits `{ accept: []; reject: []; customize: [] }`. Markup: `<section class="consent-banner" role="region" :aria-label="…">`; X con `aria-label` = `messages.close` ("Chiudi e rifiuta") che emette `reject`.

- [ ] **Step 1: Scrivere i test e2e che falliscono** in `test/consent.test.ts`:

```ts
it('server-renders the banner and no tracker script without consent', async () => {
  const html = await $fetch('/')
  expect(html).toContain('class="consent-banner"')
  expect(html).not.toMatch(/googletagmanager|hotjar\.com/)
})
it('hides the banner when a valid consent cookie exists', async () => {
  const cookie = `sdm_consent_playground=${encodeURIComponent(JSON.stringify(
    { v: 1, ts: new Date().toISOString(), choices: { ga4: false, hotjar: false } }))}`
  const html = await $fetch('/', { headers: { cookie } })
  expect(html).not.toContain('class="consent-banner"')
})
it('shows the banner again for a stale consent version', async () => { /* stesso cookie con v: 0 → banner presente */ })
it('renders nothing for unknown app', async () => {
  const html = await $fetch('/unknown')
  expect(html).not.toContain('consent-banner')
})
```

- [ ] **Step 2: Eseguire** `npx vitest run test/consent.test.ts` → FAIL.
- [ ] **Step 3: Implementare** composable e componenti. Stili del banner: fisso in basso, `max-width` ~40rem, rispetta `env(safe-area-inset-bottom)`, pulsanti `min-height: 44px` e stesso stile per Accetta/Rifiuta (tutti i valori via `var(--consent-*, default)`). "Personalizza" per ora apre `isPreferencesOpen`; il modale arriva nel Task 4.
- [ ] **Step 4: Eseguire** `npx vitest run` → i nuovi test passano, `basic.test.ts` resta invariato.
- [ ] **Step 5: Verifica manuale** con `npm run dev`: niente richieste a GA/Hotjar nella tab Network prima della scelta; dopo "Accetta" compaiono `#consent-tracker-ga4` e `#consent-tracker-hotjar`; dopo un reload il banner non c'è.
- [ ] **Step 6: Commit** `feat(analytics): add ConsentManager with consent banner`

---

### Task 4: `ConsentModal`

**Files:**
- Create: `layers/analytics/app/components/ConsentModal.vue`
- Modify: `layers/analytics/app/components/ConsentManager.vue` — montare il modale
- Test: `test/consent.test.ts` — un caso SSR

**Interfaces:**
- Consumes: `useConsent()` (Task 3), `consentMessages`, `trackerIdsOf`
- Produces: `ConsentModal.vue` props `{ open: boolean; trackerIds: TrackerId[]; initialChoices: Partial<Record<TrackerId, boolean>>; messages: ConsentMessages; privacyPolicyUrl: string }`, emits `{ save: [choices: Partial<Record<TrackerId, boolean>>]; acceptAll: []; rejectAll: []; close: [] }`.

- [ ] **Step 1: Test che fallisce**: l'HTML SSR contiene `<dialog class="consent-modal"` (chiuso) con un input `role="switch"` per `ga4` e uno per `hotjar`, nessuno dei due `checked`, più l'interruttore dei cookie tecnici `checked disabled`.
- [ ] **Step 2: Eseguire** → FAIL.
- [ ] **Step 3: Implementare**: `<dialog>` aperto con `showModal()` e chiuso con `close()` in un `watch` su `open` (lato client). L'evento `close`/`cancel` del dialog emette `close`. Ogni riga ha `<label>` collegata all'input e mostra nome, fornitore, finalità, durata. Lo stato locale delle scelte si reinizializza da `initialChoices` a ogni apertura. Backdrop `::backdrop { background: var(--consent-backdrop, rgb(0 0 0 / 0.5)) }`. Da mobile: larghezza piena, scroll interno.
- [ ] **Step 4: Eseguire** `npx vitest run` → PASS.
- [ ] **Step 5: Verifica manuale** nel playground: Tab resta nel modale, Esc chiude senza salvare (il banner resta se non c'era una scelta), "Salva" con solo GA4 → carica solo GA4; riaprire con `useConsent().openPreferences()` e disattivare GA4 → cookie `_ga*` cancellati e pagina ricaricata.
- [ ] **Step 6: Commit** `feat(analytics): add consent preferences modal`

---

### Task 5: Mixin di tema, export, documentazione

**Files:**
- Create: `layers/analytics/assets/_consent-theme.scss`
- Modify: `package.json` — `exports["./consent-theme"] = "./layers/analytics/assets/_consent-theme.scss"`
- Modify: `README.md` — sezione `<ConsentManager>`: registro, uso, `useConsent().openPreferences()`, tema, nota CSP
- Test: `test/unit/consentTheme.test.ts`

**Interfaces:**
- Produces: `@mixin theme($tokens)`, usato da un sito con `@use '@simone98dm/layer/consent-theme' as consent; :root { @include consent.theme((primary: #c00)) }`. Emette `--consent-<chiave>: <valore>`; `@error` per chiavi fuori dall'elenco dei token in Global Constraints.

- [ ] **Step 1: Test che fallisce** (con `sass` già tra le dipendenze):

```ts
import * as sass from 'sass'
const src = (body: string) => `@use '${themePath}' as consent; :root { @include consent.theme(${body}); }`
it('emits custom properties for known tokens', () => {
  expect(sass.compileString(src('(primary: #c00, radius: 4px)')).css).toMatch(/--consent-primary: #c00;[\s\S]*--consent-radius: 4px;/)
})
it('fails the build on unknown tokens', () => {
  expect(() => sass.compileString(src('(primry: #c00)'))).toThrow(/primry/)
})
```

- [ ] **Step 2: Eseguire** `npx vitest run test/unit/consentTheme.test.ts` → FAIL.
- [ ] **Step 3: Implementare** il mixin, l'export e la sezione README.
- [ ] **Step 4: Eseguire** `npx vitest run && npx eslint .` → PASS (a parte il test `©` già rotto); `npm run test:types` senza errori nuovi.
- [ ] **Step 5: Commit** `feat(analytics): add consent theme mixin and docs`

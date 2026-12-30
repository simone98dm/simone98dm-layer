# Consenso cookie e analytics — design

Data: 2026-12-19 · Stato: approvato in conversazione (approcci 1A e 2A)

## Perché

Tutti i siti che estendono `@simone98dm/layer` hanno bisogno di Google Analytics 4 e, alcuni, di
Hotjar. Per farlo in regola (GDPR + linee guida cookie del Garante, luglio 2021) serve un banner di
consenso e un pannello di preferenze. Oggi ogni sito dovrebbe rifarlo da sé. L'obiettivo è un unico
componente, `<ConsentManager app="nome-app" />`, che con un solo parametro carica tutta la
configurazione dell'app da un registro interno al layer.

## Obiettivi

- Banner piccolo per accettare o rifiutare, con un link che apre il pannello completo.
- Modale con tutti i tracker configurati per l'app, attivabili e disattivabili uno per uno, con
  salvataggio delle preferenze.
- Un solo parametro obbligatorio (`app`): tracker, ID, link alla privacy policy e lingua di default
  stanno in un registro nel layer.
- Tema di default pronto all'uso; ogni sito lo adatta al proprio design system SCSS.
- Testi in italiano e inglese.
- Tracker supportati ora: Google Analytics 4 e Hotjar. Aggiungerne uno = aggiungere una definizione,
  senza toccare banner e modale.

## Non-obiettivi

- Registro server-side delle prove di consenso: basta il cookie lato client con data e versione.
- Google Consent Mode v2 "advanced", cioè ping senza cookie prima del consenso (scartato, vedi
  Approcci).
- Rilevare la lingua dal browser: crea differenze tra server e client (hydration mismatch). La lingua
  arriva da prop o dal registro.
- Altri tracker (Clarity, Meta Pixel…): la struttura li permette, ma non li implementiamo ora.

## Anti-obiettivi (fallimento anche se "funziona")

- Qualunque richiesta a Google o Hotjar prima del consenso.
- "Rifiuta" meno visibile di "Accetta", oppure interruttori già attivi nel modale.
- Il banner che lampeggia a ogni caricamento per chi ha già scelto.
- Un sito costretto a copiare i propri colori nel registro del layer.

## Vincoli

- Nuxt 4, layer pubblicato come package privato; i consumatori compilano i `.vue` sorgenti.
- Stili in SCSS scoped (come `AppFooter`), senza dipendenza da Tailwind.
- Nessuna nuova dipendenza npm.
- Accessibilità: tutto usabile da tastiera, con focus gestito nel modale e controlli con nome.

## Approcci

**1. Quando caricare i tracker**
- **A — solo dopo il consenso (scelto).** `gtag.js` e lo script Hotjar vengono aggiunti al DOM solo
  quando l'utente li accetta. Zero richieste prima: è la lettura più sicura delle linee guida del
  Garante. Costo: nessun dato su chi rifiuta.
- B — Consent Mode v2 "advanced". GA4 parte subito con consenso negato e manda ping anonimi; Google
  stima i dati mancanti. Scartato: in Italia è una zona grigia, e Hotjar non lo supporta.

**2. Come il sito applica il proprio design system**
- **A — variabili CSS e mixin SCSS (scelto).** Banner e modale leggono variabili `--consent-*` con un
  default; il layer fornisce il mixin `consent-theme(...)` che il sito chiama con i propri token SCSS.
- B — token nel registro delle app. Scartato: duplica valori che vivono già negli SCSS dei siti, e
  col tempo si disallineano.

**Struttura (scelta in conversazione):** sotto-layer `layers/analytics/` dentro questo repo, esteso
dal layer principale. Scartati: componenti mescolati in `app/` (meno ordine) e package separato
(doppia pubblicazione e doppia CI).

## Design

### Struttura dei file

```
layers/analytics/
  nuxt.config.ts                 # defineNuxtConfig({})
  app/
    components/
      ConsentManager.vue         # ingresso pubblico: banner + modale + caricamento tracker
      ConsentBanner.vue
      ConsentModal.vue
    composables/
      useConsent.ts              # stato condiviso + API pubblica
    utils/
      consentApps.ts             # REGISTRO delle app
      consentTrackers.ts         # definizioni dei tracker (GA4, Hotjar)
      consentRecord.ts           # funzioni pure: parse/validazione/scadenza del cookie
      consentMessages.ts         # testi it/en
  assets/
    _consent-theme.scss          # mixin consent-theme()
```

Il `nuxt.config.ts` della radice diventa `extends: ['./layers/analytics']`, e in `package.json`
`"layers"` va aggiunto a `files`.

### Registro delle app (`consentApps.ts`)

```ts
export interface ConsentAppConfig {
  privacyPolicyUrl: string
  defaultLocale?: 'it' | 'en'        // default 'it'
  consentVersion: number             // da incrementare quando cambiano i tracker → il banner ricompare
  trackers: {
    ga4?: { measurementId: string }  // 'G-XXXXXXX'
    hotjar?: { siteId: number }
  }
}
export const consentApps = { playground: { … } } satisfies Record<string, ConsentAppConfig>
```

Una voce `playground` serve sia al playground sia ai test e2e. Se `app` non è nel registro:
`console.error` con l'elenco delle app valide, e il componente non mostra nulla (meglio nessun
banner che un sito che si rompe).

### Tracker (`consentTrackers.ts`)

Ogni tracker è una definizione dichiarativa:
`{ id, load(config), cookiePatterns: RegExp[], messages: { it, en } }`, dove `messages` contiene
nome, fornitore, finalità e durata dei cookie.

- **GA4**: aggiunge `https://www.googletagmanager.com/gtag/js?id=…`, poi esegue
  `gtag('js', new Date())` e `gtag('config', id)`. Cookie: `_ga`, `_ga_*`.
- **Hotjar**: lo snippet standard (`static.hotjar.com/c/hotjar-<id>.js?sv=6`). Cookie: `_hj*`.

**Revoca:** se un tracker già accettato viene disattivato, si cancellano i suoi cookie, provando
l'hostname e ogni dominio padre perché GA scrive sul dominio di primo livello, e si ricarica la
pagina. Uno script già eseguito non si può "scaricare".

### Consenso salvato (`consentRecord.ts`, pure functions)

- Cookie `sdm_consent_<app>`, letto con `useCookie` così il server sa già se mostrare il banner e
  non c'è lampeggio.
- Valore: `{ v: consentVersion, ts: ISOString, choices: { ga4: boolean, hotjar: boolean } }`.
- `maxAge` 6 mesi, `sameSite: 'lax'`, `path: '/'`.
- Il consenso è considerato valido solo se il JSON è ben formato, `v` corrisponde alla versione
  attuale, `ts` ha meno di 6 mesi e le chiavi di `choices` sono esattamente i tracker dell'app.
  Altrimenti: nessun consenso, quindi banner e nessun tracker caricato.

### Stato e API (`useConsent.ts`)

Stato condiviso con `useState` (SSR-safe): `record` e `isPreferencesOpen`.

API pubblica, così un sito può aggiungere un link "Preferenze cookie" nel footer, come richiesto dal
Garante:
`openPreferences()`, `acceptAll()`, `rejectAll()`, `save(choices)`, `hasConsent(trackerId)`.

### UI

**Banner** (fisso in basso, non blocca la pagina; `role="region"`, `aria-label`):
- testo breve + link alla privacy policy;
- pulsanti **Rifiuta** e **Accetta** con lo stesso peso visivo;
- link **Personalizza**, che apre il modale;
- **X** con `aria-label="Chiudi e rifiuta"`: chiudere equivale a rifiutare (Garante).

**Modale** (`<dialog>` nativo con `showModal()`: focus intrappolato ed Esc gratis):
- titolo, intro, link alla privacy policy;
- riga "Cookie tecnici": sempre attiva, interruttore disabilitato e acceso;
- una riga per tracker dell'app: nome, fornitore, finalità, durata, interruttore
  (`<input type="checkbox" role="switch">`) **spento di default**, o allo stato salvato;
- pulsanti **Rifiuta tutti**, **Accetta tutti**, **Salva preferenze**;
- Esc/chiudi senza salvare: se non c'era ancora una scelta, il banner resta.

### Tema

Gli stili usano sempre `var(--consent-<token>, <default>)`. Il default sta nel `var()`, non viene
impostato sull'elemento, così un sito può definire i token ovunque, anche in `:root`. Il
`<dialog>` sta nel top layer ma eredita comunque le variabili dal DOM.

Token: `bg`, `fg`, `muted`, `primary`, `primary-fg`, `border`, `radius`, `font`, `shadow`,
`z-index`, `backdrop`.

Il mixin, usato dal sito con i propri token:

```scss
@use '@simone98dm/layer/consent-theme' as consent;
:root {
  @include consent.theme((primary: $brand-primary, radius: $radius-md, font: $font-body));
}
```

Il mixin emette `--consent-<chiave>: <valore>` e dà `@error` se una chiave non esiste, così gli
errori di battitura si vedono in build. Il path si espone con
`exports["./consent-theme"] → "./layers/analytics/assets/_consent-theme.scss"`.

### Testi

`consentMessages.ts` contiene `it` ed `en` con le stesse chiavi. Lingua: prop `locale` →
`defaultLocale` del registro → `'it'`.

### Test

- **Unit** (Vitest, funzioni pure): validità del record (versione, scadenza, chiavi, JSON rotto),
  stesse chiavi in `it` ed `en`, il mixin rifiuta chiavi sconosciute (se fattibile con `sass`
  compile).
- **E2E** (`@nuxt/test-utils`, fixture esistente): senza cookie il banner viene renderizzato dal
  server e non c'è nessuno script `googletagmanager`/`hotjar` nell'HTML; con un cookie valido niente
  banner.
- Restano manuali, nel playground: caricamento effettivo dopo "Accetta", revoca con reload,
  tastiera nel modale.

## Lasciato a chi implementa

- Layout e spaziature esatte di banner e modale, dentro i vincoli sopra.
- Il testo preciso dei messaggi (chiaro, breve, conforme).
- Come strutturare internamente il caricamento degli script, purché nulla parta prima del consenso.

## Scelte prese da me (da verificare)

- Durata del consenso 6 mesi, poi si richiede.
- `consentVersion` manuale nel registro, invece di un hash automatico dei tracker.
- App sconosciuta → nessun banner + `console.error`, non un errore che rompe il sito.
- Revoca → reload della pagina.
- Nome cookie `sdm_consent_<app>`.
- Nota CSP: i siti con Content-Security-Policy devono permettere `googletagmanager.com`,
  `google-analytics.com`, `*.hotjar.com`, `*.hotjar.io`.

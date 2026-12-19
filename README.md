# @simone98dm/layer

Shared [Nuxt layer](https://nuxt.com/docs/getting-started/layers) with components common to all my projects.

Published as a **private package on GitHub Packages**.

## Install

The package is private, so the consuming project needs a `.npmrc` pointing the scope at GitHub
Packages and a GitHub token with the `read:packages` scope:

```ini
# .npmrc  (do not commit the token — read it from the environment)
@simone98dm:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```bash
npm install @simone98dm/layer
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  extends: ['@simone98dm/layer'],
})
```

Pulling straight from git also works and needs no registry or token setup:

```ts
extends: ['github:simone98dm/simone98dm-layer']
```

## Components

Auto-imported, no import statement needed.

### `<AppFooter>`

Credit line + current year. The default slot replaces the whole content.

```vue
<AppFooter />

<!-- or replace the content entirely -->
<AppFooter>
  <nav>...</nav>
</AppFooter>
```

Styles are scoped SCSS (no Tailwind dependency). `sass` ships as a runtime dependency of the
layer, since the consuming project compiles the raw `.vue` sources. Retheme from the consuming
project:

```css
.app-footer {
  --app-footer-line: #e5e5e5;
  --app-footer-ink: #111;
  --app-footer-ink-muted: #666;
}
```

### `<BuyMeCoffee>`

"Buy me a pizza" button from buymeacoffee.com (slug `simone98dm`). The script loads on the
client only; SSR, and visitors whose ad blocker drops the script, get a plain link to the profile.

```vue
<BuyMeCoffee />
```

### `<ConsentManager>`

Cookie banner + preferences modal for Google Analytics 4 and Hotjar, compliant with the Italian
Garante guidelines: no tracker script loads before consent, "Accept" and "Reject" have equal
weight, closing the banner rejects, every switch is off by default. Lives in the
`layers/analytics` sub-layer, included automatically.

```vue
<!-- app.vue -->
<ConsentManager app="my-site" />
<ConsentManager app="my-site" locale="en" />  <!-- 'it' (default) or 'en' -->
```

**Register the app** in `layers/analytics/app/utils/consentApps.ts`:

```ts
'my-site': {
  privacyPolicyUrl: '/privacy',
  defaultLocale: 'it',
  consentVersion: 1, // bump when trackers change: everyone is asked again
  trackers: {
    ga4: { measurementId: 'G-XXXXXXX' },
    hotjar: { siteId: 1234567 },
  },
},
```

An unknown `app` renders nothing and logs the registered names with `console.error`.

Mount it once, in `app.vue` (not in a page or layout that can unmount), so the choice is always
saved. It needs server-side rendering: on prerendered or cached pages (`nuxt generate`, `swr`/`isr`
route rules) the server cannot read the consent cookie, so the banner briefly appears for visitors
who already chose.

**Reopen the preferences** (the Garante requires a permanent way to change the choice), e.g. from
the footer:

```vue
<script setup lang="ts">
const { openPreferences } = useConsent()
</script>

<template>
  <button type="button" @click="openPreferences">Preferenze cookie</button>
</template>
```

`useConsent()` also exposes `hasConsent('ga4')`, `acceptAll()`, `rejectAll()` and `save(choices)`.

The choice is stored for 6 months in the `sdm_consent_<app>` cookie, readable server-side, so the
banner never flashes. Revoking a tracker deletes its cookies and reloads the page.

**Theme** from the site's own SCSS design system. Unset tokens keep the default theme, an unknown
token fails the build:

```scss
@use '@simone98dm/layer/consent-theme' as consent;

:root {
  @include consent.theme((
    primary: $brand-primary,
    primary-fg: $white,
    radius: $radius-md,
    font: $font-body,
  ));
}
```

Tokens: `bg`, `fg`, `muted`, `primary`, `primary-fg`, `border`, `radius`, `font`, `shadow`,
`z-index`, `backdrop`. Plain CSS works too: `--consent-primary: #c00;`.

Sites with a Content-Security-Policy must allow `https://www.googletagmanager.com`,
`https://*.google-analytics.com`, `https://*.hotjar.com` and `https://*.hotjar.io`.

## Development

```bash
npm install
npm run dev      # runs playground/
npm run test
npm run lint
```

Add a new shared component as `app/components/<Name>.vue` — it is picked up automatically.

## Release

Releases are automatic. Merge a PR into `main` and the `release` workflow bumps the version from
the commits since the last tag, writes `CHANGELOG.md`, tags, and publishes to GitHub Packages. It
authenticates with the built-in `GITHUB_TOKEN` — no secrets to set up.

The bump comes from the conventional-commit type of the squashed PR title:

| PR title            | Bump  | 1.0.0 becomes |
| ------------------- | ----- | ------------- |
| `feat: …`           | minor | 1.1.0         |
| `fix: …`            | patch | 1.0.1         |
| `perf: …`           | patch | 1.0.1         |
| `refactor: …`       | patch | 1.0.1         |
| `docs: …`           | patch | 1.0.1         |
| `chore: …`          | patch | 1.0.1         |
| `test:`/`ci:`/`style:` | patch | 1.0.1      |
| `feat!: …` or `BREAKING CHANGE:` | major | 2.0.0 |

A PR containing several types takes the highest bump. CI rejects a PR whose title is not a
conventional commit, since that title is what the bump is read from.

Bump, tag and publish all run in one job on purpose: GitHub does not trigger workflows for pushes
made with `GITHUB_TOKEN`, so a tag pushed by CI would never start a separate publish workflow.

Need a release without a PR? Run the `release` workflow manually from the Actions tab.

<script setup lang="ts">
import { consentApps } from '../utils/consentApps'
import type { TrackerId } from '../utils/consentApps'
import { consentMessages } from '../utils/consentMessages'
import type { ConsentLocale } from '../utils/consentMessages'
import { CONSENT_MAX_AGE_SECONDS, consentCookieName } from '../utils/consentRecord'
import type { ConsentRecord } from '../utils/consentRecord'
import { consentTrackers, deleteTrackerCookies, planConsent } from '../utils/consentTrackers'

const props = defineProps<{
  app: string
  locale?: ConsentLocale
}>()

const consent = useConsent()
const { config, trackerIds, record, needsBanner } = consent
consent.app.value = props.app

if (!config.value) {
  console.error(`[ConsentManager] Unknown app "${props.app}". Registered apps: ${Object.keys(consentApps).join(', ')}`)
}
else {
  const cookie = useCookie<unknown>(consentCookieName(props.app), {
    maxAge: CONSENT_MAX_AGE_SECONDS,
    sameSite: 'lax',
    path: '/',
  })
  consent.stored.value = cookie.value
  watch(consent.stored, (value) => {
    cookie.value = value
  })
}

const messages = computed(() => consentMessages[props.locale ?? config.value?.defaultLocale ?? 'it'])

// Trackers injected in this page; a script cannot be unloaded, so revoking one reloads the page.
const loaded = new Set<TrackerId>()

function applyConsent(current: ConsentRecord | null): void {
  const appConfig = config.value
  if (!appConfig) return
  const plan = planConsent(trackerIds.value, current?.choices, loaded)
  for (const id of plan.clear)
    deleteTrackerCookies(consentTrackers[id].cookiePatterns)
  if (plan.reload) {
    window.location.reload()
    return
  }
  for (const id of plan.load) {
    consentTrackers[id].load(appConfig)
    loaded.add(id)
  }
}

onMounted(() => {
  watch(record, applyConsent, { immediate: true })
})
</script>

<template>
  <div
    v-if="config"
    class="consent"
  >
    <ConsentBanner
      v-if="needsBanner"
      :messages="messages.banner"
      :privacy-policy-url="config.privacyPolicyUrl"
      @accept="consent.acceptAll"
      @reject="consent.rejectAll"
      @customize="consent.openPreferences"
    />
    <ConsentModal
      :open="consent.isPreferencesOpen.value"
      :tracker-ids="trackerIds"
      :initial-choices="record?.choices ?? {}"
      :messages="messages"
      :privacy-policy-url="config.privacyPolicyUrl"
      @save="consent.save"
      @accept-all="consent.acceptAll"
      @reject-all="consent.rejectAll"
      @close="consent.closePreferences"
    />
  </div>
</template>

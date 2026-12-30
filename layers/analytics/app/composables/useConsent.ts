import type { ComputedRef, Ref } from 'vue'
import { getConsentApp, trackerIdsOf } from '../utils/consentApps'
import type { ConsentAppConfig, TrackerId } from '../utils/consentApps'
import { createConsentRecord, parseConsentRecord } from '../utils/consentRecord'
import type { ConsentChoices, ConsentRecord } from '../utils/consentRecord'

export interface UseConsent {
  app: Ref<string | null>
  config: ComputedRef<ConsentAppConfig | undefined>
  trackerIds: ComputedRef<TrackerId[]>
  /** Raw stored value, synced to the consent cookie by <ConsentManager>. */
  stored: Ref<unknown>
  record: ComputedRef<ConsentRecord | null>
  needsBanner: ComputedRef<boolean>
  isPreferencesOpen: Ref<boolean>
  openPreferences(): void
  closePreferences(): void
  acceptAll(): void
  rejectAll(): void
  save(choices: ConsentChoices): void
  hasConsent(id: TrackerId): boolean
}

/** Shared consent state. The active app is set by <ConsentManager>, so e.g. a footer can call openPreferences(). */
export function useConsent(): UseConsent {
  const app = useState<string | null>('consent:app', () => null)
  const stored = useState<unknown>('consent:stored', () => null)
  const isPreferencesOpen = useState('consent:preferences-open', () => false)

  const config = computed(() => (app.value ? getConsentApp(app.value) : undefined))
  const trackerIds = computed(() => (config.value ? trackerIdsOf(config.value) : []))
  const record = computed(() => config.value
    ? parseConsentRecord(stored.value, { version: config.value.consentVersion, trackerIds: trackerIds.value })
    : null)
  const needsBanner = computed(() => config.value !== undefined && record.value === null)

  function save(choices: ConsentChoices): void {
    if (!config.value) return
    const normalized = Object.fromEntries(trackerIds.value.map(id => [id, choices[id] === true]))
    stored.value = createConsentRecord(config.value.consentVersion, normalized)
    isPreferencesOpen.value = false
  }

  const allTo = (value: boolean): ConsentChoices => Object.fromEntries(trackerIds.value.map(id => [id, value]))

  return {
    app,
    config,
    trackerIds,
    stored,
    record,
    needsBanner,
    isPreferencesOpen,
    openPreferences: () => { isPreferencesOpen.value = true },
    closePreferences: () => { isPreferencesOpen.value = false },
    acceptAll: () => save(allTo(true)),
    rejectAll: () => save(allTo(false)),
    save,
    hasConsent: id => record.value?.choices[id] === true,
  }
}

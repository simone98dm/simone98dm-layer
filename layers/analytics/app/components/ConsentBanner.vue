<script setup lang="ts">
import type { ConsentMessages } from '../utils/consentMessages'

defineProps<{
  messages: ConsentMessages['banner']
  privacyPolicyUrl: string
}>()

defineEmits<{
  accept: []
  reject: []
  customize: []
}>()
</script>

<template>
  <section
    class="consent-banner"
    role="region"
    :aria-label="messages.label"
  >
    <button
      type="button"
      class="consent-banner__close"
      :aria-label="messages.close"
      @click="$emit('reject')"
    >
      <span aria-hidden="true">×</span>
    </button>
    <p class="consent-banner__text">
      {{ messages.text }}
      <a
        class="consent-banner__privacy"
        :href="privacyPolicyUrl"
      >{{ messages.privacy }}</a>
    </p>
    <div class="consent-banner__actions">
      <button
        type="button"
        class="consent-banner__customize"
        @click="$emit('customize')"
      >
        {{ messages.customize }}
      </button>
      <div class="consent-banner__choices">
        <button
          type="button"
          class="consent-banner__button"
          @click="$emit('reject')"
        >
          {{ messages.reject }}
        </button>
        <button
          type="button"
          class="consent-banner__button"
          @click="$emit('accept')"
        >
          {{ messages.accept }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../../assets/consent-tokens' as t;

.consent-banner {
  position: fixed;
  inset-inline: 1rem;
  bottom: calc(1rem + env(safe-area-inset-bottom));
  z-index: t.$z-index;
  max-width: 40rem;
  margin-inline: auto;
  padding: 1.25rem 3rem 1.25rem 1.25rem;
  border: 1px solid t.$border;
  border-radius: t.$radius;
  background: t.$bg;
  color: t.$fg;
  font-family: t.$font;
  font-size: 0.9375rem;
  line-height: 1.5;
  box-shadow: t.$shadow;

  &__close {
    @include t.link-button;

    position: absolute;
    top: 0.25rem;
    right: 0.25rem;
    min-width: 44px;
    font-size: 1.5rem;
    line-height: 1;
    text-decoration: none;
  }

  &__text {
    margin: 0 0 1rem;
  }

  &__privacy {
    color: inherit;
    text-underline-offset: 2px;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: center;
    justify-content: space-between;
  }

  &__customize {
    @include t.link-button;

    color: t.$muted;
  }

  &__choices {
    display: flex;
    flex: 1 1 auto;
    gap: 0.75rem;
    justify-content: flex-end;
  }

  // Accept and reject share one style on purpose: equal prominence is required.
  &__button {
    @include t.button;

    flex: 1 1 0;
    max-width: 10rem;
  }
}
</style>

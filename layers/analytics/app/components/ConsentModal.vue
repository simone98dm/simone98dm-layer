<script setup lang="ts">
import type { TrackerId } from '../utils/consentApps'
import type { ConsentMessages } from '../utils/consentMessages'
import type { ConsentChoices } from '../utils/consentRecord'

const props = defineProps<{
  open: boolean
  trackerIds: TrackerId[]
  initialChoices: ConsentChoices
  messages: ConsentMessages
  privacyPolicyUrl: string
}>()

const emit = defineEmits<{
  save: [choices: ConsentChoices]
  acceptAll: []
  rejectAll: []
  close: []
}>()

const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const choices = ref<ConsentChoices>({ ...props.initialChoices })

onMounted(() => {
  watch(() => props.open, (isOpen) => {
    const el = dialog.value
    if (!el) return
    if (isOpen && !el.open) {
      // Start from what is saved each time, so unsaved toggles are discarded.
      choices.value = { ...props.initialChoices }
      el.showModal()
    }
    else if (!isOpen && el.open) {
      el.close()
    }
  }, { immediate: true })
})
</script>

<template>
  <dialog
    ref="dialog"
    class="consent-modal"
    :aria-labelledby="titleId"
    @close="emit('close')"
  >
    <header class="consent-modal__header">
      <h2
        :id="titleId"
        class="consent-modal__title"
      >
        {{ messages.modal.title }}
      </h2>
      <button
        type="button"
        class="consent-modal__close"
        :aria-label="messages.modal.close"
        @click="emit('close')"
      >
        <span aria-hidden="true">×</span>
      </button>
    </header>

    <p class="consent-modal__intro">
      {{ messages.modal.intro }}
      <a
        class="consent-modal__privacy"
        :href="privacyPolicyUrl"
      >{{ messages.banner.privacy }}</a>
    </p>

    <ul class="consent-modal__list">
      <li class="consent-modal__item">
        <div class="consent-modal__row">
          <label
            class="consent-modal__name"
            for="consent-necessary"
          >{{ messages.modal.necessaryTitle }}</label>
          <span class="consent-modal__always">{{ messages.modal.alwaysOn }}</span>
          <input
            id="consent-necessary"
            class="consent-modal__switch"
            type="checkbox"
            role="switch"
            checked
            disabled
          >
        </div>
        <p class="consent-modal__text">
          {{ messages.modal.necessaryText }}
        </p>
      </li>

      <li
        v-for="id in trackerIds"
        :key="id"
        class="consent-modal__item"
      >
        <div class="consent-modal__row">
          <label
            class="consent-modal__name"
            :for="`consent-${id}`"
          >{{ messages.trackers[id].name }}</label>
          <input
            :id="`consent-${id}`"
            v-model="choices[id]"
            class="consent-modal__switch"
            type="checkbox"
            role="switch"
          >
        </div>
        <p class="consent-modal__text">
          {{ messages.trackers[id].purpose }}
        </p>
        <dl class="consent-modal__meta">
          <dt>{{ messages.modal.provider }}</dt>
          <dd>{{ messages.trackers[id].provider }}</dd>
          <dt>{{ messages.modal.retention }}</dt>
          <dd>{{ messages.trackers[id].retention }}</dd>
        </dl>
      </li>
    </ul>

    <footer class="consent-modal__actions">
      <button
        type="button"
        class="consent-modal__button"
        @click="emit('rejectAll')"
      >
        {{ messages.modal.rejectAll }}
      </button>
      <button
        type="button"
        class="consent-modal__button"
        @click="emit('acceptAll')"
      >
        {{ messages.modal.acceptAll }}
      </button>
      <button
        type="button"
        class="consent-modal__button"
        @click="emit('save', { ...choices })"
      >
        {{ messages.modal.save }}
      </button>
    </footer>
  </dialog>
</template>

<style scoped lang="scss">
@use '../../assets/consent-tokens' as t;

.consent-modal {
  width: min(32rem, calc(100% - 2rem));
  max-height: calc(100dvh - 2rem);
  padding: 1.5rem;
  overflow-y: auto;
  border: 1px solid t.$border;
  border-radius: t.$radius;
  background: t.$bg;
  color: t.$fg;
  font-family: t.$font;
  font-size: 0.9375rem;
  line-height: 1.5;
  box-shadow: t.$shadow;

  &::backdrop {
    background: t.$backdrop;
  }

  &__header {
    display: flex;
    gap: 1rem;
    align-items: center;
    justify-content: space-between;
  }

  &__title {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.3;
  }

  &__close {
    @include t.link-button;

    min-width: 44px;
    font-size: 1.5rem;
    line-height: 1;
    text-decoration: none;
  }

  &__intro {
    margin: 0.5rem 0 1.25rem;
    color: t.$muted;
  }

  &__privacy {
    color: inherit;
    text-underline-offset: 2px;
  }

  &__list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__item {
    padding: 1rem 0;
    border-top: 1px solid t.$border;
  }

  &__row {
    display: flex;
    gap: 0.75rem;
    align-items: center;
  }

  &__name {
    flex: 1;
    font-weight: 600;
  }

  &__always {
    color: t.$muted;
    font-size: 0.8125rem;
  }

  &__text {
    margin: 0.25rem 0 0;
    color: t.$muted;
  }

  &__meta {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 0.125rem 0.75rem;
    margin: 0.5rem 0 0;
    color: t.$muted;
    font-size: 0.8125rem;

    dt {
      font-weight: 600;
    }

    dd {
      margin: 0;
    }
  }

  &__switch {
    position: relative;
    flex-shrink: 0;
    width: 44px;
    height: 24px;
    margin: 0;
    border: 1px solid t.$border;
    border-radius: 999px;
    background: t.$border;
    cursor: pointer;
    appearance: none;
    transition: background-color 150ms ease;

    &::before {
      position: absolute;
      top: 2px;
      left: 2px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: t.$bg;
      content: '';
      transition: transform 150ms ease;
    }

    &:checked {
      border-color: t.$primary;
      background: t.$primary;

      &::before {
        transform: translateX(20px);
      }
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }

    &:focus-visible {
      outline: 2px solid t.$primary;
      outline-offset: 2px;
    }

    @media (prefers-reduced-motion: reduce) {
      &,
      &::before {
        transition: none;
      }
    }
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    padding-top: 1rem;
    border-top: 1px solid t.$border;
  }

  // Same style for every choice: equal prominence is required.
  &__button {
    @include t.button;

    flex: 1 1 8rem;
  }
}
</style>

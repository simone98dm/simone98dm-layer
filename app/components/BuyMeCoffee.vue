<script setup lang="ts">
// The official snippet relies on document.writeln, which breaks after hydration.
// Instead we load the script without data-name (so it skips writeln) and call the
// window.bmcBtnWidget() builder it exposes.
const SCRIPT_SRC = 'https://cdnjs.buymeacoffee.com/1.0.0/button.prod.min.js'
const SLUG = 'simone98dm'
const PROFILE_URL = `https://buymeacoffee.com/${SLUG}`

type BmcBtnWidget = (
  text: string,
  slug: string,
  color: string,
  emoji: string,
  font?: string,
  fontColor?: string,
  outlineColor?: string,
  coffeeColor?: string,
) => string

declare global {
  interface Window {
    bmcBtnWidget?: BmcBtnWidget
  }
}

const widgetHtml = ref('')

function loadScript(): Promise<void> {
  if (window.bmcBtnWidget) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error(`Failed to load ${SCRIPT_SRC}`))
    document.head.appendChild(script)
  })
}

onMounted(async () => {
  try {
    await loadScript()
    widgetHtml.value
      = window.bmcBtnWidget?.(
        'Buy me a pizza',
        SLUG,
        '#FFDD00',
        '🍕',
        'Cookie',
        '#000000',
        '#000000',
        '#ffffff',
      ) ?? ''
  }
  catch (error) {
    // Fallback link below stays visible; ad blockers commonly cause this.
    console.warn('[BuyMeCoffee]', error)
  }
})
</script>

<template>
  <div class="buy-me-coffee">
    <!-- HTML comes from the official BMC builder with constant args -->
    <!-- eslint-disable vue/no-v-html -->
    <div
      v-if="widgetHtml"
      v-html="widgetHtml"
    />
    <!-- eslint-enable vue/no-v-html -->
    <a
      v-else
      class="buy-me-coffee__fallback"
      :href="PROFILE_URL"
      target="_blank"
      rel="noopener noreferrer"
    >
      🍕 Buy me a pizza
    </a>
  </div>
</template>

<style scoped lang="scss">
.buy-me-coffee {
  display: inline-block;

  &__fallback {
    display: inline-flex;
    align-items: center;
    min-height: 48px;
    padding: 0 1rem;
    border: 1px solid #000;
    border-radius: 0.5rem;
    background: #ffdd00;
    color: #000;
    font-weight: 600;
    text-decoration: none;
  }
}
</style>

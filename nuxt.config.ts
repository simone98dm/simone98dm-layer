// Layer config. Components in `app/components` are auto-imported
// by any project that extends this layer.
export default defineNuxtConfig({
  extends: ['./layers/analytics'],
  modules: ['@nuxt/fonts'],
})

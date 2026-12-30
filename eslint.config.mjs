// @ts-check
import { createConfigForNuxt } from '@nuxt/eslint-config/flat'

// Run `npx @eslint/config-inspector` to inspect the resolved config interactively
export default createConfigForNuxt({
  features: {
    // Rules for module authors
    tooling: true,
    // Rules for formatting
    stylistic: true,
  },
  dirs: {
    src: [
      './playground',
    ],
  },
})
  .append({
    // Test fixture pages need route names like index.vue.
    files: ['test/fixtures/**/pages/**/*.vue'],
    rules: { 'vue/multi-word-component-names': 'off' },
  })

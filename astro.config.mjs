import { defineConfig } from 'astro/config';
export default defineConfig({
  output: 'static',
  i18n: { defaultLocale: 'vi', locales: ['vi', 'en'], routing: { prefixDefaultLocale: false } },
});

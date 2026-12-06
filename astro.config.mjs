import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { getSiteOrigin } from './src/lib/domain-config.ts';

export default defineConfig({
  site: getSiteOrigin(),
  output: 'static',
  trailingSlash: 'always',
  vite: {
    plugins: [tailwindcss()],
  },
});

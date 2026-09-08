import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'MyEdit — inline writing autocomplete',
    description:
      'Ghost-text sentence completions while you write, starting with LinkedIn.',
    permissions: ['storage'],
    host_permissions: [
      'https://www.linkedin.com/*',
      // Dev + prod API origins. Narrow this before publishing.
      'http://localhost/*',
      'https://*.vercel.app/*',
    ],
    action: {
      default_title: 'MyEdit',
    },
  },
});

import { defineContentScript } from 'wxt/utils/define-content-script';
import { LinkedInSuggester } from '../lib/suggester';

export default defineContentScript({
  matches: ['https://www.linkedin.com/*'],
  runAt: 'document_idle',
  main() {
    void new LinkedInSuggester().start();
  },
});

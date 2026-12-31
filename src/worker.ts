import { handle } from '@astrojs/cloudflare/handler';
import { sentuhDatabase } from './lib/basisdata';

export default {
  fetch: handle,
  async scheduled() {
    await sentuhDatabase();
  },
};

import { defineConfig, devices } from '@playwright/test';

const live = process.env.ENGISCROLLS_LIVE_URL;
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.browser.ts',
  use: { ...devices['Desktop Chrome'], baseURL: live || 'http://localhost:4210/engiscrolls/' },
  webServer: live ? undefined : {
    command: 'npx vite preview --base /engiscrolls/ --host localhost --port 4210 --strictPort',
    url: 'http://localhost:4210/engiscrolls/',
  },
});

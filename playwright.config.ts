import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir:'./tests/e2e',fullyParallel:true,timeout:30000,retries:process.env.CI?1:0,
  failOnFlakyTests: Boolean(process.env.CI),
  reporter:[['list'],['html',{open:'never'}]],
  use:{baseURL:'http://127.0.0.1:3000',trace:'retain-on-failure'},
  projects:[{name:'chromium',use:{...devices['Desktop Chrome']}},{name:'webkit',use:{...devices['Desktop Safari']}}],
  webServer:{command:'node node_modules/next/dist/bin/next start --hostname 127.0.0.1',url:'http://127.0.0.1:3000/api/health',reuseExistingServer:!process.env.CI,timeout:60000}
});

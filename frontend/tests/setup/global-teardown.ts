import { FullConfig } from '@playwright/test';

async function globalTeardown(config: FullConfig) {
  console.log('🧹 SongNodes E2E Test Teardown...');


  console.log('✅ SongNodes E2E Test Teardown Complete');
}

export default globalTeardown;
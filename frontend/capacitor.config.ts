import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.synapse.notes',
  appName: 'Synapse Notes',
  webDir: 'dist',
  // The colour behind the page while it loads, so there is no white flash.
  backgroundColor: '#050505',
};

export default config;

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.publicvoting.app',
  appName: '大眾投票表決系統',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;

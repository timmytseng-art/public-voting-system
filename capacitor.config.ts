import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.publicvoting.app',
  appName: '大眾投票表決系統',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    // Lets the web version detect it's running in the system browser as
    // part of the app's sign-in hand-off flow, and lets the app register
    // the publicvotingsystem:// deep link scheme (wired up in
    // AndroidManifest.xml by `npx cap sync`, plus the manual step in
    // README.md to add the intent-filter).
    App: {
      launchUrl: '',
    },
  },
};

export default config;

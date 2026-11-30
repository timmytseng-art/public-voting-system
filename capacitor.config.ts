import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.publicvoting.app',
  appName: '大眾投票表決系統',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    App: {
      launchUrl: '',
    },
    // NOTE: @capacitor-firebase/authentication has no googleWebClientId
    // (or similar) config key here — it reads the Web OAuth client
    // automatically from google-services.json (the oauth_client entry
    // with client_type: 3). skipNativeAuth/providers are the only Google
    // sign-in related options at this level; the Credential Manager
    // toggle (useCredentialManager) is a per-call option passed to
    // signInWithGoogle() in firebase.ts, not a plugin config key.
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com'],
    },
  },
};

export default config;

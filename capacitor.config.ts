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
    // webClientId is the OAuth 2.0 Web client (client_type: 3 in
    // google-services.json) from the same Firebase Android app — the
    // native Google sign-in flow (GoogleAuthProviderHandler) needs this
    // to request an ID token Firebase can verify, even though the app
    // itself is Android. Without it, the plugin's internal handler is
    // never initialized and calling signInWithGoogle() throws either
    // "null object reference" (missing entirely) or Google error code 10
    // / DEVELOPER_ERROR (present but wrong value).
    //
    // If you regenerate google-services.json (e.g. after adding a new
    // SHA fingerprint), re-check this value — look for the oauth_client
    // entry with "client_type": 3 and copy its "client_id".
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com'],
      googleWebClientId: '947750687933-5fkdjj2aj55fbtudadu74rvt7gdp5c31.apps.googleusercontent.com',
    },
  },
};

export default config;

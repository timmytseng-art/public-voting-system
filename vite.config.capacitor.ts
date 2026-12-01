import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Used for the Capacitor/Android app build — relative base so the
// packaged app loads assets correctly from the local file system.
export default defineConfig({
  plugins: [react()],
  base: './',
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// IMPORTANT: change `base` to match your GitHub repository name
// e.g. if your repo is https://github.com/yourname/public-voting-system
// then base should be '/public-voting-system/'
export default defineConfig({
  plugins: [react()],
  base: '/public-voting-system/',
});

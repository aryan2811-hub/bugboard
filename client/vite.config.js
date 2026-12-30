import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local development: the React app runs on Vite's port and /api calls are
// forwarded to the Express backend on port 5000, so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});

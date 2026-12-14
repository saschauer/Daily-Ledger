import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH is "/" for a subdomain (ledger.saschauer.com)
// or "/Daily-Ledger/" for a path (saschauer.com/Daily-Ledger).
export default defineConfig({
  plugins: [react()],
  base: process.env.BASE_PATH ?? '/',
});

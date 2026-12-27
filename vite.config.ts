import { defineConfig } from 'vite';
/** Relative Pfade: Der Ordner dist/ läuft in jedem Verzeichnis eines Webservers. */
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } });

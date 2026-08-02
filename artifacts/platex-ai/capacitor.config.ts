import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Platex AI — Capacitor configuration
 *
 * Build for Android:
 *   pnpm run build:cap          # compile React to dist/public
 *   pnpm run cap:sync           # copy dist/public into android/ + sync plugins
 *   pnpm run cap:open:android   # open in Android Studio to build APK / run on device
 *
 * The API server URL is read from VITE_API_URL at build time (see below).
 * For local testing with a real device on the same network, set:
 *   VITE_API_URL=http://<your-machine-ip>:<port>
 * For production, set VITE_API_URL to your deployed API domain.
 *
 * If VITE_API_URL is not set, the app falls back to relative URLs which
 * work when running in a web browser but will fail inside a Capacitor
 * WebView (no local server). Always set it for native builds.
 */

const config: CapacitorConfig = {
  appId: 'com.platex.ai',
  appName: 'Platex AI',

  // webDir must match vite.cap.config.ts build.outDir (minus the project root)
  webDir: 'dist/public',

  // ── Android-specific settings ────────────────────────────────────────────
  android: {
    // Allow cleartext HTTP for local dev (remove or set to false for production)
    allowMixedContent: true,
    // Keep the status bar dark to match the all-black design
    backgroundColor: '#000000',
  },

  // ── iOS-specific settings ────────────────────────────────────────────────
  ios: {
    backgroundColor: '#000000',
  },

  // ── Server settings ──────────────────────────────────────────────────────
  // Uncomment and set `url` to enable live reload against a running dev server.
  // This overrides webDir during development.
  //
  // server: {
  //   url: 'http://192.168.1.100:5173',
  //   cleartext: true,
  // },

  // ── Plugin configuration ─────────────────────────────────────────────────
  plugins: {
    // SplashScreen config (requires @capacitor/splash-screen)
    // SplashScreen: {
    //   launchShowDuration: 0,
    //   backgroundColor: '#000000',
    // },
  },
};

export default config;

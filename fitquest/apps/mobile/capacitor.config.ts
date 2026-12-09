import type { CapacitorConfig } from '@capacitor/cli';

/**
 * appId is PERMANENT once you publish — change it before your first Play upload
 * if you want your own identity (e.g. com.yourcompany.fitquest).
 */
const config: CapacitorConfig = {
  appId: 'com.fitquest.app',
  appName: 'FitQuest',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#0B1020',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#0B1020',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0B1020',
      overlaysWebView: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#A3E635',
    },
    SpeechRecognition: {
      language: 'en-US',
    },
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;

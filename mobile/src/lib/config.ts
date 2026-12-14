import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Local `netlify dev` default port. */
const DEV_API_PORT = 8888;

function devApiUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:${DEV_API_PORT}`;
  }
  // On a device, reach the dev machine through the same host Metro is served from.
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:${DEV_API_PORT}`;
}

/**
 * Without EXPO_PUBLIC_API_URL: dev talks to the local `netlify dev`, and a production web build (the
 * shareable preview, `npm run preview:deploy`) talks to the Netlify site serving it.
 */
function defaultApiUrl(): string {
  if (__DEV__) return devApiUrl();
  return Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '';
}

/** Base URL of the Netlify site serving /api. Set EXPO_PUBLIC_API_URL for native builds (see eas.json). */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || defaultApiUrl()).replace(/\/$/, '');

export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

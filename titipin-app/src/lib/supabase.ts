import { createClient } from '@supabase/supabase-js'
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string) || 'https://kggqzjchlcqwkxcwazud.supabase.co'
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy'

/**
 * Persistent auth storage adapter:
 * - On Android/iOS native (Capacitor), persists Supabase session tokens in native SharedPreferences
 *   so login survives force-close, device reboot, WebView cache eviction, and APK upgrades.
 * - Automatically migrates any existing session found in WebView localStorage into Preferences.
 * - On web browsers, falls back cleanly to localStorage.
 */
const capacitorAuthStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { value } = await Preferences.get({ key })
        if (value !== null) return value
      } catch (err) {
        console.warn('Preferences.getItem warning:', err)
      }
      // Migrate existing session from WebView localStorage if present
      try {
        const legacy = window.localStorage.getItem(key)
        if (legacy !== null) {
          await Preferences.set({ key, value: legacy })
          return legacy
        }
      } catch {
        // ignore
      }
      return null
    }
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      // ignore localStorage quota/availability errors
    }
    if (Capacitor.isNativePlatform()) {
      try {
        await Preferences.set({ key, value })
      } catch (err) {
        console.warn('Preferences.setItem warning:', err)
      }
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      window.localStorage.removeItem(key)
    } catch {
      // ignore
    }
    if (Capacitor.isNativePlatform()) {
      try {
        await Preferences.remove({ key })
      } catch (err) {
        console.warn('Preferences.removeItem warning:', err)
      }
    }
  },
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: capacitorAuthStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: { eventsPerSecond: 10 },
  },
})

const LAST_EMAIL_KEY = 'titipin_last_email_v1'

export async function saveLastLoginEmail(email: string): Promise<void> {
  const clean = email.trim()
  if (!clean) return
  try {
    window.localStorage.setItem(LAST_EMAIL_KEY, clean)
  } catch {
    // ignore
  }
  if (Capacitor.isNativePlatform()) {
    try {
      await Preferences.set({ key: LAST_EMAIL_KEY, value: clean })
    } catch {
      // ignore
    }
  }
}

export async function loadLastLoginEmail(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { value } = await Preferences.get({ key: LAST_EMAIL_KEY })
      if (value) return value
    } catch {
      // ignore
    }
  }
  try {
    return window.localStorage.getItem(LAST_EMAIL_KEY) || ''
  } catch {
    return ''
  }
}

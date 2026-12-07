import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { BottomNav } from './BottomNav'
import { useStore } from '../store/useStore'
import { supabase } from '../lib/supabase'
import { checkForAppUpdate, type AppVersionInfo } from '../lib/versionService'
import { requestNotificationPermission } from '../lib/notificationService'
import { AppUpdateModal } from './AppUpdateModal'

export function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)
  const [availableUpdate, setAvailableUpdate] = useState<AppVersionInfo | null>(null)
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false)
  const mainRef = useRef<HTMLElement | null>(null)
  const pathnameRef = useRef(location.pathname)

  useEffect(() => {
    pathnameRef.current = location.pathname
    mainRef.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    // Request native Android notification permission & initialize channel
    requestNotificationPermission().catch(console.warn)

    // Check for new app updates in Supabase
    checkForAppUpdate().then((update) => {
      if (update) {
        setAvailableUpdate(update)
        setIsUpdateModalOpen(true)
      }
    })

    // Handle Android deep link callback from email confirmation / password recovery / Xendit payment return page
    const handleDeepLinkUrl = async (url?: string | null) => {
      if (!url || !url.startsWith('com.titipin.app://auth-callback')) return

      if (url.includes('payment_return=1')) {
        window.dispatchEvent(new CustomEvent('titipin:payment-return', { detail: { url } }))
        return
      }

      const isRecovery = url.includes('type=recovery')
      try {
        const queryPart = url.split('?')[1]?.split('#')[0] || ''
        const hashPart = url.split('#')[1] || ''
        const queryParams = new URLSearchParams(queryPart)
        const hashParams = new URLSearchParams(hashPart)

        const code = queryParams.get('code') || hashParams.get('code')
        const access_token = hashParams.get('access_token') || queryParams.get('access_token')
        const refresh_token = hashParams.get('refresh_token') || queryParams.get('refresh_token')

        if (code) {
          await supabase.auth.exchangeCodeForSession(code)
          navigate(isRecovery ? '/auth?reset=1' : '/', { replace: true })
          return
        }

        if (access_token && refresh_token) {
          await supabase.auth.setSession({ access_token, refresh_token })
          navigate(isRecovery ? '/auth?reset=1' : '/', { replace: true })
          return
        }
      } catch (err) {
        console.warn('Deep link auth session error:', err)
      }
      navigate(isRecovery ? '/auth?reset=1' : '/auth?verified=1', { replace: true })
    }

    let urlListener: { remove: () => Promise<void> } | null = null
    let appStateListener: { remove: () => Promise<void> } | null = null
    if (Capacitor.isNativePlatform()) {
      // Keep Supabase session token auto-refreshed whenever app returns to foreground
      supabase.auth.startAutoRefresh()
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          supabase.auth.startAutoRefresh()
        } else {
          supabase.auth.stopAutoRefresh()
        }
      }).then((handle) => {
        appStateListener = handle
      })

      // Handle cold start launch via deep link
      CapApp.getLaunchUrl().then((res) => {
        if (res?.url) handleDeepLinkUrl(res.url)
      })

      // Handle warm resume via deep link
      CapApp.addListener('appUrlOpen', ({ url }) => {
        handleDeepLinkUrl(url)
      }).then((handle) => {
        urlListener = handle
      })
    }

    return () => {
      urlListener?.remove()
      appStateListener?.remove()
    }
  }, [])

  useEffect(() => {
    let initialCheckDone = false

    const applyAuthenticatedUser = (user: { id: string; email?: string; user_metadata?: Record<string, any> }) => {
      const displayName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'
      useStore.setState({
        isAuthenticated: true,
        userId: user.id,
        userEmail: user.email || '',
        userName: displayName,
      })
      useStore.getState().refreshUserProfile(user.id)
      useStore.getState().loadActiveBooking(user.id)
    }

    const clearAuthState = (shouldRedirect: boolean) => {
      useStore.setState({
        isAuthenticated: false,
        userId: null,
        userEmail: '',
        userName: '',
        hasActiveLocker: false,
        activeBookingId: null,
        activeBooking: null,
        activeBookings: [],
        selectedActiveBookingIndex: 0,
        isOverdue: false,
        lateFee: 0,
        hasMonthlyPlan: false,
        planExpiresAt: null,
      })
      if (shouldRedirect) {
        const currentPath = pathnameRef.current
        if (currentPath !== '/auth' && currentPath !== '/login' && currentPath !== '/faq') {
          navigate('/auth', { replace: true })
        }
      }
    }

    // Check persisted session from native SharedPreferences / localStorage on startup
    supabase.auth.getSession().then(({ data: { session } }) => {
      initialCheckDone = true
      if (session?.user) {
        applyAuthenticatedUser(session.user)
        // If user already has a valid saved session and landed on /auth (not password reset), go straight Home
        const currentPath = pathnameRef.current
        const isResetFlow = window.location.search.includes('reset=1')
        if ((currentPath === '/auth' || currentPath === '/login') && !isResetFlow) {
          navigate('/', { replace: true })
        }
      } else {
        clearAuthState(true)
      }
      setIsCheckingAuth(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/auth?reset=1', { replace: true })
      }
      if (session?.user) {
        applyAuthenticatedUser(session.user)
      } else if (event === 'SIGNED_OUT' || initialCheckDone) {
        clearAuthState(true)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const isFullScreenPage = ['/chat-support'].includes(location.pathname)

  return (
    <div className="min-h-screen bg-gray-50 flex justify-center">
      {/* Mobile viewport */}
      <div className="relative w-full max-w-md bg-white min-h-screen flex flex-col shadow-xl">
        {/* Page content */}
        <main ref={mainRef} className={`flex-1 flex flex-col ${isFullScreenPage ? 'overflow-hidden h-screen max-h-screen' : 'overflow-y-auto pb-20'}`}>
          <Outlet />
        </main>
        <BottomNav />

        {/* In-App Update Modal Prompt */}
        {availableUpdate && (
          <AppUpdateModal
            updateInfo={availableUpdate}
            isOpen={isUpdateModalOpen}
            onClose={() => setIsUpdateModalOpen(false)}
          />
        )}
      </div>
    </div>
  )
}

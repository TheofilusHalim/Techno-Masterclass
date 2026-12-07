import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell, ChevronRight, Package,
  HelpCircle, MessageSquare, Navigation, Loader2, AlertCircle, RefreshCw, AlertTriangle, Clock
} from 'lucide-react'
import { useStore } from '../store/useStore'
import { formatTime } from '../utils/time'
import { fetchHubsWithAvailability, type HubWithStats } from '../lib/lockerService'
import { supabase } from '../lib/supabase'
import { LiveMap } from '../components/LiveMap'
import { useTranslation } from '../utils/i18n'

function formatIDR(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function getOverdueDetails(expiresAt: string | undefined | null, nowMs: number) {
  if (!expiresAt) return { minutes: 0, fee: 2000 }
  const diffMs = Math.max(0, nowMs - new Date(expiresAt).getTime())
  const minutes = Math.max(1, Math.floor(diffMs / 60000))
  const fee = minutes <= 30 ? 2000 : 2000 + Math.ceil((minutes - 30) / 30) * 1000
  return { minutes, fee }
}

function formatOverdueDuration(minutes: number, lang: string) {
  if (minutes <= 0) return lang === 'en' ? 'Just expired' : 'Baru saja habis'
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60
  if (days > 0) {
    return lang === 'en' ? `${days}d ${hours}h overdue` : `Lewat ${days} hari ${hours} jam`
  }
  if (hours > 0) {
    return lang === 'en' ? `${hours}h ${mins}m overdue` : `Lewat ${hours} jam ${mins} mnt`
  }
  return lang === 'en' ? `${mins}m overdue` : `Lewat ${mins} menit`
}

export function Home() {
  const navigate = useNavigate()
  const {
    userName,
    isAuthenticated,
    hasActiveLocker,
    activeBookings,
    lockerNumber,
    remainingSeconds,
    isOverdue,
    unreadNotifications,
    setSelectedHub,
    setConnectionStatus,
  } = useStore()

  const { t, language } = useTranslation()

  const [hubs, setHubs] = useState<HubWithStats[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!hasActiveLocker) return
    const interval = setInterval(() => setNowMs(Date.now()), 30000)
    return () => clearInterval(interval)
  }, [hasActiveLocker])

  const loadData = async () => {
    setLoading(true)
    setFetchError(null)
    const { data, error } = await fetchHubsWithAvailability()
    if (error) {
      setFetchError(error)
      setConnectionStatus('error', error)
    } else {
      setConnectionStatus('connected')
      setHubs(data)
    }
    setLoading(false)
  }

  useEffect(() => {
    loadData()

    // Realtime listener on lockers table: reload availability automatically
    const channel = supabase
      .channel('home:lockers_listener')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lockers' }, () => {
        loadData()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const nearestHub = hubs[0]

  const overdueBookings = activeBookings.filter(
    (b) => b.status === 'overdue' || (new Date(b.expires_at).getTime() <= nowMs && b.status !== 'finished')
  )
  const hasAnyOverdue =
    hasActiveLocker &&
    (overdueBookings.length > 0 || isOverdue || (activeBookings.length === 0 && remainingSeconds <= 0))
  const isAlmostUp = hasActiveLocker && !hasAnyOverdue && remainingSeconds > 0 && remainingSeconds <= 600
  const primaryOverdue = overdueBookings[0]
  const totalOverdueFee =
    overdueBookings.length > 0
      ? overdueBookings.reduce((sum, b) => sum + getOverdueDetails(b.expires_at, nowMs).fee, 0)
      : 2000
  const primaryOverdueDuration = primaryOverdue
    ? formatOverdueDuration(getOverdueDetails(primaryOverdue.expires_at, nowMs).minutes, language)
    : language === 'en'
    ? 'Rental time expired'
    : 'Waktu sewa habis'
  const overdueUnitsLabel =
    overdueBookings.length > 0
      ? overdueBookings.map((b) => b.locker?.locker_number).filter(Boolean).join(', ')
      : lockerNumber
  const nonOverdueCount = Math.max(0, activeBookings.length - overdueBookings.length)

  const handleSelectNearest = () => {
    if (nearestHub) {
      setSelectedHub(nearestHub.name, nearestHub.id)
    }
    navigate('/hub-detail')
  }

  return (
    <div className="flex flex-col min-h-full bg-white">
      {/* Header */}
      <div className="bg-gradient-to-br from-emerald-800 via-green-700 to-green-800 px-4 pt-12 pb-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-green-100 text-xs">
            <Navigation size={13} aria-hidden="true" />
            <span>{t('homeLocation')}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label={language === 'en' ? 'Notifications' : 'Notifikasi'}
              className="relative w-11 h-11 rounded-full bg-green-800/80 hover:bg-green-900 flex items-center justify-center transition-colors"
            >
              <Bell size={18} className="text-white" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-red-600 rounded-full text-[10px] text-white flex items-center justify-center font-bold">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {/* Profile Avatar / Sign In Button */}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate('/account')}
                aria-label={language === 'en' ? 'My Account' : 'Akun Saya'}
                className="w-11 h-11 rounded-full bg-green-800 hover:bg-green-900 border border-green-300 flex items-center justify-center text-white text-sm font-bold shadow-xs transition-colors"
              >
                {userName ? userName.charAt(0).toUpperCase() : 'U'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="px-4 min-h-[44px] bg-white text-green-800 rounded-full text-xs font-bold shadow-xs hover:bg-green-50 transition-colors"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-green-100 text-xs font-medium">
              {isAuthenticated
                ? language === 'en'
                  ? `Welcome back, ${userName}`
                  : `Halo, ${userName}`
                : language === 'en'
                ? 'Welcome to Titipin'
                : 'Selamat datang di Titipin'}
            </p>
            <h1 className="text-white text-2xl font-bold mt-0.5">{t('homeFindLocker')}</h1>
          </div>
        </div>
        <p className="text-green-100 text-xs mt-0.5">{t('homeFindLockerSub')}</p>
      </div>

      <div className="flex-1 px-4 py-4 space-y-4">
        {/* Active / Overdue locker banner */}
        {hasActiveLocker && (
          hasAnyOverdue ? (
            <button
              type="button"
              onClick={() => navigate('/my-locker')}
              className="w-full text-left bg-rose-700 hover:bg-rose-800 active:scale-[0.99] border border-rose-800 text-white rounded-2xl p-4 shadow-md shadow-rose-700/25 transition-all space-y-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={22} className="text-white" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-block bg-amber-400 text-amber-950 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide">
                      {language === 'en' ? 'Overdue • Late Fee Active' : 'Overtime • Denda Berjalan'}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-white mt-1 leading-snug tabular-nums">
                    {overdueBookings.length > 1
                      ? language === 'en'
                        ? `${overdueBookings.length} Overdue Lockers: ${overdueUnitsLabel}`
                        : `${overdueBookings.length} Loker Overtime: ${overdueUnitsLabel}`
                      : language === 'en'
                      ? `Locker ${overdueUnitsLabel} Rental Expired`
                      : `Waktu Sewa Loker ${overdueUnitsLabel} Habis`}
                  </p>
                  <p className="text-xs text-rose-100 mt-0.5 tabular-nums">
                    {primaryOverdueDuration} •{' '}
                    {language === 'en' ? 'Running fine' : 'Denda saat ini'}{' '}
                    <strong className="text-white">{formatIDR(totalOverdueFee)}</strong>
                    {nonOverdueCount > 0
                      ? language === 'en'
                        ? ` (+${nonOverdueCount} active)`
                        : ` (+${nonOverdueCount} loker aktif)`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="w-full min-h-[44px] bg-white text-rose-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs font-extrabold">
                <span>
                  {language === 'en' ? 'Pay Late Fee & Retrieve Items' : 'Bayar Denda & Ambil Barang'}
                </span>
                <ChevronRight size={16} className="text-rose-700 flex-shrink-0" aria-hidden="true" />
              </div>
            </button>
          ) : isAlmostUp ? (
            <button
              type="button"
              onClick={() => navigate('/my-locker')}
              className="w-full flex items-center justify-between bg-amber-50 border-2 border-amber-400 rounded-2xl px-4 py-3.5 hover:bg-amber-100/80 transition-colors shadow-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-700 flex items-center justify-center flex-shrink-0">
                  <Clock size={18} className="text-white" aria-hidden="true" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-xs text-amber-900 font-bold">
                    {language === 'en' ? 'Rental Ending Soon' : 'Waktu Sewa Hampir Habis'}
                  </p>
                  <p className="text-sm font-bold text-gray-900 tabular-nums truncate">
                    {language === 'en'
                      ? `Locker ${lockerNumber} • ${formatTime(remainingSeconds)}`
                      : `Loker ${lockerNumber} • ${formatTime(remainingSeconds)}`}
                  </p>
                </div>
              </div>
              <span className="flex-shrink-0 inline-flex items-center gap-1 text-xs font-bold text-amber-900 ml-2">
                {language === 'en' ? 'Extend' : 'Perpanjang'}
                <ChevronRight size={15} aria-hidden="true" />
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/my-locker')}
              className="w-full flex items-center justify-between bg-green-50 border border-green-200 rounded-2xl px-4 py-3 hover:bg-green-100 transition-colors shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-green-700 flex items-center justify-center">
                  <Package size={18} className="text-white" aria-hidden="true" />
                </div>
                <div className="text-left">
                  <p className="text-xs text-green-700 font-semibold">
                    {activeBookings && activeBookings.length > 1
                      ? t('homeMultiActiveLocker', { count: activeBookings.length, units: '' }).split('•')[0]
                      : t('homeActiveLocker')}
                  </p>
                  <p className="text-sm font-semibold text-gray-800 tabular-nums">
                    {activeBookings && activeBookings.length > 1
                      ? `Unit: ${activeBookings.map((b) => b.locker?.locker_number).filter(Boolean).join(', ')}`
                      : t('homeActiveLockerSub', { number: lockerNumber, time: formatTime(remainingSeconds) })}
                  </p>
                </div>
              </div>
              <ChevronRight size={16} className="text-green-700 flex-shrink-0" aria-hidden="true" />
            </button>
          )
        )}

        {/* Real Leaflet Map */}
        <LiveMap hubs={hubs} onSelectHub={(hub) => { setSelectedHub(hub.name, hub.id); navigate('/hub-detail') }} />

        {/* Nearest hub card with live Supabase data */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
          {loading ? (
            <div className="flex items-center gap-3 py-3 text-gray-600">
              <Loader2 size={18} className="animate-spin text-green-700 flex-shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-gray-800">
                  {language === 'en' ? 'Loading nearest hub...' : 'Memuat data hub terdekat...'}
                </p>
                <p className="text-xs text-gray-500">
                  {language === 'en' ? 'Fetching real-time locker availability' : 'Mengambil ketersediaan loker real-time'}
                </p>
              </div>
            </div>
          ) : fetchError ? (
            <div className="space-y-3 py-1">
              <div className="flex items-start gap-2.5 text-rose-700">
                <AlertCircle size={18} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    {language === 'en' ? 'Failed to load locker hubs' : 'Gagal memuat data hub loker'}
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {language === 'en'
                      ? 'Check your internet connection and try again.'
                      : 'Periksa koneksi internet Anda lalu coba muat ulang.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={loadData}
                className="w-full min-h-[44px] py-2.5 bg-green-700 text-white rounded-xl font-semibold text-xs hover:bg-green-800 transition-colors flex items-center justify-center gap-1.5"
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>{language === 'en' ? 'Try Again' : 'Coba Lagi'}</span>
              </button>
            </div>
          ) : !nearestHub ? (
            <div className="py-2 text-center space-y-2">
              <p className="text-sm font-semibold text-gray-800">
                {language === 'en' ? 'No locker hubs available right now' : 'Belum ada hub loker tersedia saat ini'}
              </p>
              <button
                type="button"
                onClick={loadData}
                className="min-h-[44px] px-4 py-2 bg-green-50 text-green-700 rounded-xl font-semibold text-xs hover:bg-green-100 transition-colors"
              >
                {language === 'en' ? 'Refresh' : 'Muat Ulang'}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{t('homeNearestHub')}</p>
                  <p className="text-base font-semibold text-gray-800 mt-0.5">{nearestHub.name}</p>
                  <p className="text-xs text-gray-600">
                    {nearestHub.sub_location || 'Main Lobby'}
                    {nearestHub.distance_km !== undefined ? ` • ${nearestHub.distance_km} km away` : ''}
                  </p>
                </div>

                <span className="bg-green-100 text-green-800 text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap tabular-nums">
                  {nearestHub.total_available} {t('homeFree').toLowerCase()}
                </span>
              </div>

              {/* S, M, L slot availability badges */}
              <div className="flex gap-2 mt-3 flex-wrap">
                {[
                  { s: 'S', n: nearestHub.slots.S },
                  { s: 'M', n: nearestHub.slots.M },
                  { s: 'L', n: nearestHub.slots.L },
                ].map(({ s, n }) => (
                  <span
                    key={s}
                    className={`text-xs px-2.5 py-1 rounded-lg font-medium tabular-nums ${
                      n > 0 ? 'bg-gray-100 text-gray-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    Size {s}:{' '}
                    <strong className={n > 0 ? 'text-green-700' : 'text-rose-700'}>
                      {n > 0 ? n : language === 'en' ? 'Full' : 'Penuh'}
                    </strong>
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={handleSelectNearest}
                className="w-full mt-3 min-h-[44px] py-2.5 bg-green-50 text-green-700 rounded-xl font-semibold text-xs hover:bg-green-100 transition-colors"
              >
                {language === 'en' ? 'Select This Hub' : 'Pilih Hub Ini'}
              </button>
            </>
          )}
        </div>

        {/* Book CTA */}
        <button
          onClick={() => navigate('/nearby-lockers')}
          className="w-full py-4 bg-green-700 text-white rounded-2xl font-semibold text-base shadow-lg shadow-green-700/30 hover:bg-green-800 active:scale-95 transition-all"
        >
          {language === 'en' ? 'Book a locker' : 'Pesan Loker Sekarang'}
        </button>

        {/* Quick links */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => navigate('/faq')}
            className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 hover:bg-gray-100 transition-colors"
          >
            <HelpCircle size={18} className="text-green-700" />
            <span className="text-sm font-medium text-gray-700">FAQ</span>
          </button>
          <button
            onClick={() => navigate('/live-chat')}
            className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 hover:bg-gray-100 transition-colors"
          >
            <MessageSquare size={18} className="text-green-700" />
            <span className="text-sm font-medium text-gray-700">Live chat</span>
          </button>
        </div>
      </div>
    </div>
  )
}

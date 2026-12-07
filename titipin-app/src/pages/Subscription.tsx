import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Crown,
  Sparkles,
  Tag,
  Calendar,
  CreditCard,
  Layers,
  Backpack,
  Briefcase,
  Package,
  MapPin,
  Bell,
  MessageSquare,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  ChevronRight,
} from 'lucide-react'
import { useStore } from '../store/useStore'
import { useTranslation } from '../utils/i18n'

function formatIDR(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatExpiryDate(iso?: string | null, lang: 'id' | 'en' = 'id') {
  if (!iso) return lang === 'en' ? '30 days after activation' : '30 hari sejak aktivasi'
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return lang === 'en' ? '30 days' : '30 hari'
    return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return lang === 'en' ? '30 days' : '30 hari'
  }
}

export function Subscription() {
  const navigate = useNavigate()
  const {
    hasMonthlyPlan,
    planExpiresAt,
    activeBookings,
    transactions,
    loadTransactions,
    refreshUserProfile,
    userId,
  } = useStore()
  const { language } = useTranslation()

  useEffect(() => {
    if (userId) {
      refreshUserProfile(userId)
      loadTransactions(userId)
    }
  }, [userId, refreshUserProfile, loadTransactions])

  // Compute real total savings from free VIP locker rentals
  const vipRentals = transactions.filter(
    (tx) => tx.type === 'subscription' && tx.status !== 'plan' && tx.lockerNumber !== 'Member Pass'
  )
  const totalSaved = vipRentals.reduce((sum, tx) => {
    const hours = tx.duration || 1
    const hourlyRate = tx.lockerSize === 'S' ? 2000 : 3000
    return sum + hours * hourlyRate
  }, 0)

  const activeSubscriptionCount = activeBookings.filter(
    (b) => b.payment_type === 'subscription' && (b.status === 'active' || b.status === 'extended')
  ).length

  const benefits = [
    {
      icon: Backpack,
      iconBg: 'bg-emerald-100 text-emerald-700',
      tag: language === 'en' ? 'Size S Locker' : 'Loker Ukuran S',
      title: language === 'en' ? 'Free Hourly Rentals' : 'Gratis Sewa Per Jam',
      desc:
        language === 'en'
          ? 'Backpacks, 16" laptops & daily essentials'
          : 'Tas ransel, laptop 16", & barang bawaan harian',
      metric: 'Rp 0',
      metricSub: language === 'en' ? '/ hour' : '/ jam',
    },
    {
      icon: Briefcase,
      iconBg: 'bg-green-100 text-green-700',
      tag: language === 'en' ? 'Size M Locker' : 'Loker Ukuran M',
      title: language === 'en' ? 'Free Cabin & Helmet Storage' : 'Gratis Koper Kabin & Helm',
      desc:
        language === 'en'
          ? 'Full-face helmets, jackets & 20" cabin luggage'
          : 'Helm full-face, jaket, & koper kabin 20 inch',
      metric: 'Rp 0',
      metricSub: language === 'en' ? '/ hour' : '/ jam',
    },
    {
      icon: Package,
      iconBg: 'bg-amber-100 text-amber-700',
      tag: language === 'en' ? 'Multi-Locker Quota' : 'Kuota Multi-Loker',
      title: language === 'en' ? 'Up to 3 Simultaneous Lockers' : 'Hingga 3 Loker Sekaligus',
      desc:
        language === 'en'
          ? 'Use multiple lockers at once at the same or different hubs'
          : 'Pakai beberapa loker bersamaan di hub yang sama atau berbeda',
      metric: '3',
      metricSub: language === 'en' ? 'lockers' : 'loker',
    },
    {
      icon: MapPin,
      iconBg: 'bg-teal-100 text-teal-700',
      tag: language === 'en' ? 'All Locations' : 'Seluruh Lokasi',
      title: language === 'en' ? 'Access Every Titipin Hub' : 'Berlaku di Semua Hub Titipin',
      desc:
        language === 'en'
          ? 'Campuses, train stations, airports & malls in Surabaya'
          : 'Kampus, stasiun, bandara, & mall di Surabaya & Sidoarjo',
      metric: '18',
      metricSub: 'hub',
    },
    {
      icon: Bell,
      iconBg: 'bg-blue-100 text-blue-700',
      tag: language === 'en' ? 'Anti-Fine Guard' : 'Pengingat Anti-Denda',
      title: language === 'en' ? '10-Minute Expiry Alert' : 'Notifikasi 10 Menit Sebelum Habis',
      desc:
        language === 'en'
          ? 'Extend anytime from your phone without penalty'
          : 'Perpanjang kapan saja lewat aplikasi tanpa penalti',
      metric: '10m',
      metricSub: 'alert',
    },
    {
      icon: MessageSquare,
      iconBg: 'bg-purple-100 text-purple-700',
      tag: language === 'en' ? 'Priority Support' : 'Bantuan Prioritas',
      title: language === 'en' ? '24/7 Live Chat Assistance' : 'Layanan Titi Support 24/7',
      desc:
        language === 'en'
          ? 'Fast troubleshooting for door & booking issues'
          : 'Penanganan cepat untuk kendala pintu atau pemesanan',
      metric: '24/7',
      metricSub: 'VIP',
    },
  ]

  return (
    <div className="flex flex-col min-h-full bg-gray-50">
      {/* Top Hero Banner inspired by Gojek PLUS */}
      <div className="bg-gradient-to-b from-green-700 via-green-800 to-emerald-900 px-4 pt-12 pb-8 text-white relative overflow-hidden">
        {/* Decorative subtle radial glows */}
        <div className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-emerald-400/15 blur-2xl" />
        <div className="pointer-events-none absolute bottom-0 -left-10 w-36 h-36 rounded-full bg-amber-300/10 blur-2xl" />

        {/* Navigation row */}
        <div className="relative flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label={language === 'en' ? 'Back' : 'Kembali'}
            className="w-9 h-9 rounded-full bg-black/25 hover:bg-black/35 text-white flex items-center justify-center transition-colors"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="inline-flex items-center gap-1.5 bg-white text-green-900 px-3.5 py-1.5 rounded-full shadow-md">
            <Crown size={15} className="text-amber-500" />
            <span className="text-xs font-black tracking-wide uppercase">Titipin VIP</span>
          </div>

          <div className="w-9" />
        </div>

        {/* Savings Highlight Dark Card */}
        <div className="relative bg-black/25 backdrop-blur-xs border border-white/15 rounded-2xl p-4 text-center shadow-lg">
          <p className="text-xs text-green-200 font-medium">
            {hasMonthlyPlan
              ? language === 'en'
                ? 'Total savings with your active plan'
                : 'Total hemat paket aktif Anda'
              : language === 'en'
              ? 'Potential monthly savings with VIP Pass'
              : 'Potensi hemat bulanan Member VIP'}
          </p>
          <p className="text-3xl font-black text-white tracking-tight mt-1">
            {hasMonthlyPlan
              ? totalSaved > 0
                ? formatIDR(totalSaved)
                : formatIDR(0)
              : `${formatIDR(250000)}+`}
          </p>
          <div className="inline-flex items-center gap-1.5 mt-2 bg-white/10 px-3 py-1 rounded-full text-[11px] text-green-100 font-medium">
            <TrendingUp size={13} className="text-amber-300 flex-shrink-0" />
            <span>
              {hasMonthlyPlan && totalSaved > 0
                ? language === 'en'
                  ? `You saved from ${vipRentals.length} free VIP rentals!`
                  : `Sudah hemat dari ${vipRentals.length}x sewa loker gratis!`
                : language === 'en'
                ? 'The more you store with Titipin, the more you save!'
                : 'Makin sering pakai Titipin, makin hemat!'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Sheet */}
      <div className="flex-1 -mt-4 bg-gray-50 rounded-t-3xl px-4 pt-5 pb-28 space-y-5 relative z-10">
        {/* Active / Package Summary Card */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-green-700 to-emerald-600 text-white flex items-center justify-center shadow-xs flex-shrink-0">
                <Crown size={22} className="text-amber-300" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-gray-900">
                  {language === 'en' ? 'Titipin VIP Pass' : 'Paket Member VIP'}
                </h2>
                <p className="text-xs text-gray-500">
                  {language === 'en' ? '30 days unlimited Size S & M' : '30 hari bebas sewa Size S & M'}
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${
                hasMonthlyPlan
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              {hasMonthlyPlan
                ? language === 'en'
                  ? 'Active'
                  : 'Aktif'
                : language === 'en'
                ? 'Not Active'
                : 'Belum Aktif'}
            </span>
          </div>

          {/* Highlight Savings Strip */}
          <div className="bg-emerald-50 border border-emerald-200/70 rounded-xl px-3 py-2.5 flex items-center gap-2 text-xs text-emerald-900">
            <Sparkles size={15} className="text-emerald-600 flex-shrink-0" />
            <span>
              {hasMonthlyPlan ? (
                totalSaved > 0 ? (
                  <>
                    {language === 'en' ? 'You have saved ' : 'Kamu sudah hemat '}
                    <strong className="text-emerald-700">{formatIDR(totalSaved)}</strong>
                    {language === 'en' ? ' with this pass!' : ' pakai paket ini!'}
                  </>
                ) : language === 'en' ? (
                  'Your VIP Pass is ready! Book Size S or M lockers for Rp 0.'
                ) : (
                  'Waktu yang tepat untuk mulai berhemat! Sewa loker S & M gratis sekarang.'
                )
              ) : language === 'en' ? (
                'Flat Rp125,000/month — pay once and enjoy free Size S & M lockers daily.'
              ) : (
                'Cukup Rp125.000/bulan — bayar sekali, bebas biaya sewa loker S & M setiap hari.'
              )}
            </span>
          </div>

          {/* Plan Details Rows */}
          <div className="space-y-2.5 pt-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 flex items-center gap-2">
                <Tag size={14} className="text-gray-400" />
                {language === 'en' ? 'Subscription price' : 'Harga langganan'}
              </span>
              <span className="font-bold text-gray-900">{formatIDR(125000)}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 flex items-center gap-2">
                <Calendar size={14} className="text-gray-400" />
                {hasMonthlyPlan
                  ? language === 'en'
                    ? 'Valid until'
                    : 'Berlaku hingga'
                  : language === 'en'
                  ? 'Duration'
                  : 'Masa aktif'}
              </span>
              <span className="font-bold text-gray-900 text-right">
                {hasMonthlyPlan
                  ? formatExpiryDate(planExpiresAt, language)
                  : language === 'en'
                  ? '30 full days'
                  : '30 hari penuh'}
              </span>
            </div>

            {hasMonthlyPlan && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-500 flex items-center gap-2">
                  <Layers size={14} className="text-gray-400" />
                  {language === 'en' ? 'Active locker quota' : 'Kuota loker terpakai'}
                </span>
                <span className="font-bold text-emerald-700">
                  {activeSubscriptionCount} / 3 {language === 'en' ? 'active' : 'aktif'}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 flex items-center gap-2">
                <CreditCard size={14} className="text-gray-400" />
                {language === 'en' ? 'Payment methods' : 'Metode pembayaran'}
              </span>
              <span className="font-semibold text-gray-800">QRIS, E-Wallet, VA</span>
            </div>
          </div>
        </div>

        {/* Benefits Section — Voucher / Ticket style cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-extrabold text-gray-900">
              {language === 'en' ? 'Your VIP Benefits' : 'Keuntungan Member VIP'}
            </h3>
            <span className="text-[11px] font-bold text-green-700 bg-green-100 px-2.5 py-0.5 rounded-full">
              {benefits.length} {language === 'en' ? 'benefits' : 'benefit'}
            </span>
          </div>

          <div className="space-y-2.5">
            {benefits.map(({ icon: Icon, iconBg, tag, title, desc, metric, metricSub }) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-gray-200 shadow-2xs flex items-stretch overflow-hidden"
              >
                {/* Left Content */}
                <div className="flex items-center gap-3 p-3.5 flex-1 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${iconBg}`}
                  >
                    <Icon size={20} />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-bold text-green-700 uppercase tracking-wide">
                      {tag}
                    </span>
                    <p className="text-sm font-extrabold text-gray-900 leading-snug">{title}</p>
                    <p className="text-[11px] text-gray-500 leading-snug mt-0.5">{desc}</p>
                  </div>
                </div>

                {/* Right Ticket Metric Stub */}
                <div className="w-20 flex-shrink-0 border-l border-dashed border-gray-200 bg-gray-50/70 flex flex-col items-center justify-center px-2 py-3 text-center">
                  <span className="text-base font-black text-green-800 leading-none">{metric}</span>
                  <span className="text-[10px] font-medium text-gray-500 mt-1">{metricSub}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Terms Note */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-800">
            <ShieldCheck size={16} className="text-green-700 flex-shrink-0" />
            <span>{language === 'en' ? 'Subscription Terms' : 'Ketentuan Paket Langganan'}</span>
          </div>
          <ul className="space-y-1.5 text-[11px] text-gray-600 leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>
                {language === 'en'
                  ? 'Covers Size S and Size M lockers for up to 3 active lockers simultaneously.'
                  : 'Mencakup loker ukuran S dan M hingga maksimal 3 loker aktif bersamaan.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>
                {language === 'en'
                  ? 'Size L lockers (Rp5,000/hour), 4th simultaneous locker, and overdue fines are billed separately.'
                  : 'Loker ukuran L (Rp5.000/jam), loker ke-4 bersamaan, dan denda keterlambatan dihitung terpisah.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>
                {language === 'en'
                  ? 'Double-subscription protection prevents accidental duplicate charges while active.'
                  : 'Proteksi anti-langganan ganda mencegah tagihan dobel selama paket masih aktif.'}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Sticky Bottom CTA */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-gray-200 px-4 py-3.5 z-40">
        {hasMonthlyPlan ? (
          <button
            type="button"
            onClick={() => navigate('/nearby-lockers')}
            className="w-full py-3.5 bg-green-700 hover:bg-green-800 active:scale-[0.98] text-white rounded-2xl font-bold text-sm shadow-md shadow-green-700/25 flex items-center justify-center gap-2 transition-all"
          >
            <span>
              {language === 'en' ? 'Book a Free VIP Locker Now' : 'Pesan Loker Gratis VIP Sekarang'}
            </span>
            <ChevronRight size={17} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/payment?type=subscription')}
            className="w-full py-3.5 bg-green-700 hover:bg-green-800 active:scale-[0.98] text-white rounded-2xl font-bold text-sm shadow-md shadow-green-700/25 flex items-center justify-center gap-2 transition-all"
          >
            <Crown size={17} className="text-amber-300" />
            <span>
              {language === 'en'
                ? `Activate VIP Pass • ${formatIDR(125000)}/mo`
                : `Aktifkan Member VIP • ${formatIDR(125000)}/bln`}
            </span>
          </button>
        )}
      </div>
    </div>
  )
}

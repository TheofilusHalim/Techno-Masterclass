import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Crown,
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

  const coreBenefits = [
    {
      icon: Backpack,
      iconBg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
      tagColor: 'text-emerald-700',
      stubBg: 'bg-emerald-50/70',
      metricColor: 'text-emerald-800',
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
      iconBg: 'bg-green-50 text-green-700 border border-green-200/80',
      tagColor: 'text-green-700',
      stubBg: 'bg-green-50/70',
      metricColor: 'text-green-800',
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
      iconBg: 'bg-amber-50 text-amber-700 border border-amber-200/80',
      tagColor: 'text-amber-700',
      stubBg: 'bg-amber-50/70',
      metricColor: 'text-amber-800',
      tag: language === 'en' ? 'Multi-Locker Quota' : 'Kuota Multi-Loker',
      title: language === 'en' ? 'Up to 3 Simultaneous Lockers' : 'Hingga 3 Loker Sekaligus',
      desc:
        language === 'en'
          ? 'Use multiple lockers at once at the same or different hubs'
          : 'Pakai beberapa loker bersamaan di hub yang sama atau berbeda',
      metric: '3',
      metricSub: language === 'en' ? 'lockers' : 'loker',
    },
  ]

  const supportingBenefits = [
    {
      icon: MapPin,
      iconBg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70',
      title: language === 'en' ? 'Access Every Titipin Hub' : 'Berlaku di Semua Hub Titipin',
      desc:
        language === 'en'
          ? 'Campuses, stations, airports & malls in Surabaya & Sidoarjo'
          : 'Kampus, stasiun, bandara, & mall di Surabaya & Sidoarjo',
      badge: '18 hub',
    },
    {
      icon: Bell,
      iconBg: 'bg-gray-100 text-gray-700 border border-gray-200/80',
      title: language === 'en' ? '10-Minute Expiry Alert' : 'Notifikasi 10 Menit Sebelum Habis',
      desc:
        language === 'en'
          ? 'Extend anytime from your phone without penalty'
          : 'Perpanjang kapan saja lewat aplikasi tanpa penalti',
      badge: '10 mnt',
    },
    {
      icon: MessageSquare,
      iconBg: 'bg-gray-100 text-gray-700 border border-gray-200/80',
      title: language === 'en' ? 'Titi Live Chat Assistance' : 'Layanan Titi Support Harian',
      desc:
        language === 'en'
          ? 'Fast troubleshooting every day 07:00-22:00 WIB for door & booking issues'
          : 'Penanganan cepat setiap hari 07:00-22:00 WIB untuk kendala pintu atau pemesanan',
      badge: '07-22 WIB',
    },
  ]

  return (
    <div className="flex flex-col min-h-full bg-gray-50">
      {/* Top Hero Banner */}
      <div className="bg-gradient-to-b from-green-700 via-green-800 to-emerald-900 px-4 pt-12 pb-8 text-white relative overflow-hidden">

        {/* Navigation row */}
        <div className="relative flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label={language === 'en' ? 'Back' : 'Kembali'}
            className="w-11 h-11 rounded-full bg-black/25 hover:bg-black/35 text-white flex items-center justify-center transition-colors"
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>

          <div className="inline-flex items-center gap-1.5 bg-white text-green-900 px-3.5 py-1.5 rounded-full shadow-md">
            <Crown size={15} className="text-amber-500" aria-hidden="true" />
            <span className="text-xs font-black tracking-wide uppercase">Titipin VIP</span>
          </div>

          <div className="w-11" />
        </div>

        {/* Savings Highlight Dark Card */}
        <div className="relative bg-black/25 backdrop-blur-xs border border-white/15 rounded-2xl p-4 text-center shadow-lg">
          <p className="text-xs text-green-100 font-medium">
            {hasMonthlyPlan
              ? language === 'en'
                ? 'Total savings with your active plan'
                : 'Total hemat paket aktif Anda'
              : language === 'en'
              ? 'Flat 30-day VIP Pass price'
              : 'Tarif tetap Paket VIP 30 hari'}
          </p>
          <p className="text-3xl font-black text-white tracking-tight mt-1 tabular-nums">
            {hasMonthlyPlan
              ? totalSaved > 0
                ? formatIDR(totalSaved)
                : formatIDR(0)
              : formatIDR(125000)}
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
            <ShieldCheck size={15} className="text-emerald-700 flex-shrink-0" aria-hidden="true" />
            <span>
              {hasMonthlyPlan ? (
                totalSaved > 0 ? (
                  <>
                    {language === 'en' ? 'You have saved ' : 'Kamu sudah hemat '}
                    <strong className="text-emerald-700 tabular-nums">{formatIDR(totalSaved)}</strong>
                    {language === 'en' ? ' with this pass!' : ' pakai paket ini!'}
                  </>
                ) : language === 'en' ? (
                  'Your VIP Pass is ready! Book Size S or M lockers for Rp 0.'
                ) : (
                  'Waktu yang tepat untuk mulai berhemat! Sewa loker S & M gratis sekarang.'
                )
              ) : language === 'en' ? (
                'Flat Rp125,000/month. Pay once and enjoy free Size S & M lockers daily.'
              ) : (
                'Cukup Rp125.000/bulan. Bayar sekali, bebas biaya sewa loker S & M setiap hari.'
              )}
            </span>
          </div>

          {/* Plan Details Rows */}
          <div className="space-y-2.5 pt-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 flex items-center gap-2">
                <Tag size={14} className="text-gray-500" aria-hidden="true" />
                {language === 'en' ? 'Subscription price' : 'Harga langganan'}
              </span>
              <span className="font-bold text-gray-900 tabular-nums">{formatIDR(125000)}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 flex items-center gap-2">
                <Calendar size={14} className="text-gray-500" aria-hidden="true" />
                {hasMonthlyPlan
                  ? language === 'en'
                    ? 'Valid until'
                    : 'Berlaku hingga'
                  : language === 'en'
                  ? 'Duration'
                  : 'Masa aktif'}
              </span>
              <span className="font-bold text-gray-900 text-right tabular-nums">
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
                  <Layers size={14} className="text-gray-500" aria-hidden="true" />
                  {language === 'en' ? 'Active locker quota' : 'Kuota loker terpakai'}
                </span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {activeSubscriptionCount} / 3 {language === 'en' ? 'active' : 'aktif'}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 flex items-center gap-2">
                <CreditCard size={14} className="text-gray-500" aria-hidden="true" />
                {language === 'en' ? 'Payment methods' : 'Metode pembayaran'}
              </span>
              <span className="font-semibold text-gray-800">QRIS, E-Wallet, VA</span>
            </div>
          </div>
        </div>

        {/* Core VIP Benefits (Featured Voucher Tickets) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-extrabold text-gray-900">
              {language === 'en' ? 'Core VIP Perks' : 'Keuntungan Utama VIP'}
            </h3>
            <span className="text-[11px] font-bold text-green-800 bg-green-100 px-2.5 py-0.5 rounded-full tabular-nums">
              {coreBenefits.length + supportingBenefits.length} {language === 'en' ? 'benefits' : 'benefit'}
            </span>
          </div>

          <div className="space-y-2.5">
            {coreBenefits.map(({ icon: Icon, iconBg, tagColor, stubBg, metricColor, tag, title, desc, metric, metricSub }) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-gray-200 shadow-2xs flex items-stretch overflow-hidden"
              >
                {/* Left Content */}
                <div className="flex items-center gap-3 p-3.5 flex-1 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${iconBg}`}
                  >
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span className={`inline-block text-[10px] font-bold uppercase tracking-wide ${tagColor}`}>
                      {tag}
                    </span>
                    <p className="text-sm font-extrabold text-gray-900 leading-snug">{title}</p>
                    <p className="text-[11px] text-gray-600 leading-snug mt-0.5">{desc}</p>
                  </div>
                </div>

                {/* Right Ticket Metric Stub */}
                <div
                  className={`w-20 flex-shrink-0 border-l border-dashed border-gray-200 ${stubBg} flex flex-col items-center justify-center px-2 py-3 text-center`}
                >
                  <span className={`text-base font-black leading-none tabular-nums ${metricColor}`}>{metric}</span>
                  <span className="text-[10px] font-medium text-gray-600 mt-1">{metricSub}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Supporting Perks (Compact Grouped List for RHYTHM 2 Hierarchy) */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-gray-600 uppercase tracking-wide px-1">
            {language === 'en' ? 'Included Facilities' : 'Fasilitas Pendukung'}
          </h3>
          <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
            {supportingBenefits.map(({ icon: Icon, iconBg, title, desc, badge }) => (
              <div key={title} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${iconBg}`}>
                    <Icon size={17} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900 leading-snug">{title}</p>
                    <p className="text-[11px] text-gray-600 leading-snug mt-0.5">{desc}</p>
                  </div>
                </div>
                <span className="flex-shrink-0 text-[11px] font-bold text-green-800 bg-green-50 border border-green-200/70 px-2.5 py-1 rounded-lg tabular-nums whitespace-nowrap">
                  {badge}
                </span>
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

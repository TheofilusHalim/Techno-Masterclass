import { useEffect, useState } from 'react'
import {
  Receipt,
  CalendarDays,
  MapPin,
  CreditCard,
  ArrowLeft,
  Clock,
  Crown,
  Timer,
  AlertTriangle,
  PackageCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useStore, type Transaction } from '../store/useStore'
import { useTranslation } from '../utils/i18n'

type TransactionFilter = 'all' | 'per-hour' | 'subscription' | 'fine'

function formatIDR(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(dateStr: string, lang: string = 'id') {
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return dateStr
  }
}

function resolveTxCategory(tx: Transaction): 'vip-plan' | 'vip-rental' | 'fine' | 'per-hour' {
  const locLower = (tx.location || '').toLowerCase()
  if (tx.type === 'fine' || locLower.includes('denda') || locLower.includes('overdue')) {
    return 'fine'
  }
  if (tx.status === 'plan' || tx.lockerNumber === 'Member Pass') {
    return 'vip-plan'
  }
  if (tx.type === 'subscription') {
    return 'vip-rental'
  }
  return 'per-hour'
}

export function Transactions() {
  const navigate = useNavigate()
  const { transactions, loadTransactions, userId } = useStore()
  const { t, language } = useTranslation()
  const [filter, setFilter] = useState<TransactionFilter>('all')

  useEffect(() => {
    loadTransactions(userId || undefined)
  }, [loadTransactions, userId])

  const counts = {
    all: transactions.length,
    'per-hour': transactions.filter((tx) => resolveTxCategory(tx) === 'per-hour').length,
    subscription: transactions.filter((tx) => {
      const c = resolveTxCategory(tx)
      return c === 'vip-plan' || c === 'vip-rental'
    }).length,
    fine: transactions.filter((tx) => resolveTxCategory(tx) === 'fine').length,
  }

  const FILTERS: Array<{ key: TransactionFilter; label: string; count: number }> = [
    { key: 'all', label: language === 'en' ? 'All' : 'Semua', count: counts.all },
    { key: 'per-hour', label: language === 'en' ? 'Hourly' : 'Per Jam', count: counts['per-hour'] },
    { key: 'subscription', label: 'VIP', count: counts.subscription },
    { key: 'fine', label: language === 'en' ? 'Fines' : 'Denda', count: counts.fine },
  ]

  const filtered = transactions.filter((tx) => {
    if (filter === 'all') return true
    const cat = resolveTxCategory(tx)
    if (filter === 'fine') return cat === 'fine'
    if (filter === 'subscription') return cat === 'vip-plan' || cat === 'vip-rental'
    return cat === 'per-hour'
  })

  return (
    <div className="flex flex-col min-h-full bg-white">
      {/* Header */}
      <div className="bg-green-700 px-4 pt-12 pb-5 text-white">
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={() => navigate(-1)}
            aria-label={language === 'en' ? 'Back' : 'Kembali'}
            className="p-2 rounded-full bg-green-600 hover:bg-green-500 active:scale-95 transition-all text-white"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-2xl font-black tracking-tight">{t('txTitle')}</h1>
        </div>

        {/* 4 Category Filter Pills */}
        <div className="grid grid-cols-4 gap-1.5 pb-0.5">
          {FILTERS.map(({ key, label, count }) => {
            const active = filter === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-1.5 py-2 rounded-xl text-[11px] font-bold transition-all text-center flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-white text-green-800 shadow-sm'
                    : 'bg-green-800/80 text-green-200 hover:bg-green-600 hover:text-white'
                }`}
              >
                <span className="truncate">{label}</span>
                {count > 0 && (
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full font-extrabold ${
                      active
                        ? key === 'fine'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-green-100 text-green-800'
                        : 'bg-black/20 text-green-100'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex-1 px-4 py-5 overflow-y-auto">
        <div className="flex items-center justify-between mb-3 text-xs text-gray-500">
          <span>{t('txShowing', { count: filtered.length })}</span>
          <span className="font-semibold text-green-700">{t('txAuditSecure')}</span>
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
              {filter === 'fine' ? (
                <AlertTriangle size={30} className="text-gray-400" />
              ) : filter === 'subscription' ? (
                <Crown size={30} className="text-gray-400" />
              ) : filter === 'per-hour' ? (
                <Timer size={30} className="text-gray-400" />
              ) : (
                <Receipt size={30} className="text-gray-400" />
              )}
            </div>
            <p className="text-sm font-bold text-gray-700">
              {filter === 'fine'
                ? language === 'en'
                  ? 'No Late Fine Payments'
                  : 'Tidak Ada Transaksi Denda'
                : filter === 'subscription'
                ? language === 'en'
                  ? 'No Member VIP Transactions'
                  : 'Belum Ada Transaksi Member VIP'
                : filter === 'per-hour'
                ? language === 'en'
                  ? 'No Hourly Rental Payments'
                  : 'Belum Ada Transaksi Per Jam'
                : t('txNoData')}
            </p>
            <p className="text-xs text-gray-400 mt-1 max-w-xs mx-auto">
              {filter === 'fine'
                ? language === 'en'
                  ? 'Great job! You have no overdue fine history.'
                  : 'Bagus! Anda belum memiliki riwayat pembayaran denda keterlambatan.'
                : t('txNoDataSub')}
            </p>
            {filter !== 'fine' && (
              <button
                onClick={() => navigate('/nearby-lockers')}
                className="mt-4 px-5 py-2.5 bg-green-700 text-white rounded-xl text-xs font-bold hover:bg-green-800 active:scale-95 transition-all"
              >
                {t('txBookNow')}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((tx) => {
              const category = resolveTxCategory(tx)
              const isVipPlan = category === 'vip-plan'
              const isVipRental = category === 'vip-rental'
              const isFine = category === 'fine'

              const iconConfig = isFine
                ? {
                    Icon: AlertTriangle,
                    boxClass: 'bg-rose-100 text-rose-600 border border-rose-200',
                    tagText: language === 'en' ? 'Overdue Fine' : 'Denda Overdue',
                    tagClass: 'bg-rose-50 text-rose-700 border border-rose-200',
                    statusText: language === 'en' ? 'Paid' : 'Lunas',
                    statusClass: 'bg-rose-100 text-rose-800',
                    amountClass: 'text-rose-700',
                  }
                : isVipPlan
                ? {
                    Icon: Crown,
                    boxClass: 'bg-amber-100 text-amber-600 border border-amber-200',
                    tagText: 'VIP 30 Hari',
                    tagClass: 'bg-amber-50 text-amber-800 border border-amber-200',
                    statusText: language === 'en' ? 'Active' : 'Aktif',
                    statusClass: 'bg-amber-100 text-amber-900',
                    amountClass: 'text-gray-900',
                  }
                : isVipRental
                ? {
                    Icon: PackageCheck,
                    boxClass: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
                    tagText: `Size ${tx.lockerSize} • VIP`,
                    tagClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
                    statusText: language === 'en' ? 'VIP Free' : 'Gratis VIP',
                    statusClass: 'bg-emerald-100 text-emerald-800',
                    amountClass: 'text-emerald-700',
                  }
                : {
                    Icon: Timer,
                    boxClass: 'bg-green-100 text-green-700 border border-green-200',
                    tagText: `Size ${tx.lockerSize}`,
                    tagClass: 'bg-gray-100 text-gray-700 border border-gray-200',
                    statusText: language === 'en' ? 'Success' : 'Berhasil',
                    statusClass: 'bg-emerald-100 text-emerald-800',
                    amountClass: 'text-gray-900',
                  }

              const { Icon } = iconConfig
              const cleanLocation = tx.location.replace(/\s*\(Denda Overdue\)\s*/i, '').trim()

              return (
                <div
                  key={tx.id}
                  className={`bg-white border rounded-2xl p-4 shadow-xs transition-all ${
                    isFine
                      ? 'border-rose-200/80 hover:border-rose-300'
                      : isVipPlan
                      ? 'border-amber-200/80 hover:border-amber-300'
                      : 'border-gray-200 hover:border-green-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${iconConfig.boxClass}`}
                      >
                        <Icon size={20} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                          <p className="text-sm font-extrabold text-gray-900">
                            {isVipPlan
                              ? language === 'en'
                                ? 'VIP Member Pass (30 Days)'
                                : 'Paket Langganan 30 Hari'
                              : isFine
                              ? `${language === 'en' ? 'Late Fine' : 'Denda'} • Loker ${tx.lockerNumber}`
                              : isVipRental
                              ? `Loker ${tx.lockerNumber} (Member VIP)`
                              : `Loker ${tx.lockerNumber}`}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.2 rounded-md ${iconConfig.tagClass}`}
                          >
                            {iconConfig.tagText}
                          </span>
                        </div>

                        <p className="text-xs text-gray-600 flex items-center gap-1 truncate mb-2">
                          <MapPin size={12} className="text-gray-400 flex-shrink-0" />
                          <span className="truncate">{cleanLocation}</span>
                        </p>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Date Badge */}
                          <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-600 text-[10px] font-medium px-2 py-0.5 rounded-md border border-gray-200/60">
                            <CalendarDays size={11} className="text-gray-400" />
                            {formatDate(tx.date, language)}
                          </span>

                          {/* Duration Badge */}
                          {tx.duration && !isFine && (
                            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[10px] font-semibold px-2 py-0.5 rounded-md border border-emerald-200/60">
                              <Clock size={11} className="text-emerald-600" />
                              {tx.duration} {language === 'en' ? 'Hrs' : 'Jam'}
                            </span>
                          )}

                          {/* Payment Method Badge */}
                          <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 text-[10px] font-semibold px-2 py-0.5 rounded-md border border-blue-200/60">
                            <CreditCard size={11} className="text-blue-600" />
                            {isVipRental
                              ? language === 'en'
                                ? 'VIP Quota'
                                : 'Kuota VIP'
                              : tx.method || 'QRIS'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <p className={`text-sm font-black ${iconConfig.amountClass}`}>
                        {formatIDR(tx.amount)}
                      </p>
                      <span
                        className={`inline-block mt-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${iconConfig.statusClass}`}
                      >
                        {iconConfig.statusText}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

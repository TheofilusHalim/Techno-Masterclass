import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  MapPin,
  Clock,
  ChevronRight,
  ArrowLeft,
  Loader2,
  Radio,
  X,
  ArrowUpDown,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { useStore } from '../store/useStore'
import { fetchHubsWithAvailability, type HubWithStats } from '../lib/lockerService'
import { supabase } from '../lib/supabase'
import { useTranslation } from '../utils/i18n'

type HubCategoryFilter = 'all' | 'campus' | 'station' | 'mall' | 'other'
type SizeFilter = 'all' | 'S' | 'M' | 'L'
type SortMode = 'nearest' | 'most-available'

function normalizeCategory(category?: string | null): Exclude<HubCategoryFilter, 'all'> {
  const c = (category || '').toLowerCase().trim()
  if (c === 'campus') return 'campus'
  if (c === 'station' || c === 'transport' || c === 'airport' || c === 'terminal') return 'station'
  if (c === 'mall' || c === 'shopping') return 'mall'
  return 'other'
}

const CATEGORY_KEYWORDS: Record<Exclude<HubCategoryFilter, 'all'>, string> = {
  campus: 'kampus campus universitas univ',
  station: 'stasiun station terminal bandara airport transport',
  mall: 'mall plaza trade center belanja',
  other: 'rs rumah sakit hospital mitra keluarga lainnya other',
}

export function NearbyLockers() {
  const navigate = useNavigate()
  const { setSelectedHub, connectionStatus } = useStore()
  const { language } = useTranslation()

  const [hubs, setHubs] = useState<HubWithStats[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<HubCategoryFilter>('all')
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('all')
  const [sortBy, setSortBy] = useState<SortMode>('nearest')

  const loadData = useCallback(async () => {
    setFetchError(null)
    const { data, error } = await fetchHubsWithAvailability()
    if (error) {
      setFetchError(error)
    } else if (data) {
      setHubs(data)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadData()

    const channel = supabase
      .channel('nearby:lockers_listener')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lockers' }, () => {
        void loadData()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [loadData])

  const categoryCounts = useMemo(() => {
    const counts: Record<HubCategoryFilter, number> = {
      all: hubs.length,
      campus: 0,
      station: 0,
      mall: 0,
      other: 0,
    }
    hubs.forEach((h) => {
      const cat = normalizeCategory(h.category)
      counts[cat] += 1
    })
    return counts
  }, [hubs])

  const categories: Array<{ key: HubCategoryFilter; label: string; count: number }> = [
    { key: 'all', label: language === 'en' ? 'All' : 'Semua', count: categoryCounts.all },
    { key: 'campus', label: language === 'en' ? 'Campus' : 'Kampus', count: categoryCounts.campus },
    { key: 'station', label: 'Transport', count: categoryCounts.station },
    { key: 'mall', label: 'Mall', count: categoryCounts.mall },
    { key: 'other', label: language === 'en' ? 'Hospital' : 'RS & Lainnya', count: categoryCounts.other },
  ]

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const matched = hubs.filter((h) => {
      const cat = normalizeCategory(h.category)
      const matchesCategory = activeCategory === 'all' || cat === activeCategory
      const matchesSize = sizeFilter === 'all' || (h.slots[sizeFilter] ?? 0) > 0
      if (!matchesCategory || !matchesSize) return false
      if (!q) return true

      const haystack = [
        h.name,
        h.sub_location || '',
        h.address || '',
        CATEGORY_KEYWORDS[cat],
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(q)
    })

    return [...matched].sort((a, b) => {
      if (sortBy === 'most-available') {
        const diff = (b.total_available ?? 0) - (a.total_available ?? 0)
        if (diff !== 0) return diff
      }
      return (a.distance_km ?? 999) - (b.distance_km ?? 999)
    })
  }, [hubs, search, activeCategory, sizeFilter, sortBy])

  const hasActiveFilters = search.trim().length > 0 || activeCategory !== 'all' || sizeFilter !== 'all'

  const resetFilters = () => {
    setSearch('')
    setActiveCategory('all')
    setSizeFilter('all')
  }

  const handleSelectHub = (hub: HubWithStats) => {
    setSelectedHub(hub.name, hub.id)
    navigate('/hub-detail')
  }

  const getCategoryTag = (category?: string | null) => {
    const cat = normalizeCategory(category)
    if (cat === 'campus') return language === 'en' ? 'Campus' : 'Kampus'
    if (cat === 'station') return 'Transport'
    if (cat === 'mall') return 'Mall'
    return language === 'en' ? 'Hospital' : 'Rumah Sakit'
  }

  return (
    <div className="flex flex-col min-h-full bg-white">
      {/* Header */}
      <div className="bg-green-700 px-4 pt-12 pb-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label={language === 'en' ? 'Back' : 'Kembali'}
              className="w-11 h-11 rounded-full bg-green-800/80 hover:bg-green-900 flex items-center justify-center transition-colors flex-shrink-0"
            >
              <ArrowLeft size={18} className="text-white" aria-hidden="true" />
            </button>
            <h1 className="text-white text-xl font-bold truncate">
              {language === 'en' ? 'Nearby Lockers' : 'Cari Hub Loker'}
            </h1>
          </div>
          <span className="flex items-center gap-1.5 text-[11px] bg-green-800 text-green-100 px-2.5 py-1 rounded-full flex-shrink-0 font-medium">
            <Radio
              size={11}
              className={connectionStatus === 'connected' ? 'text-green-200' : 'text-amber-300'}
              aria-hidden="true"
            />
            Live
          </span>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="nearby-hub-search" className="sr-only">
            {language === 'en' ? 'Search locker hubs' : 'Cari hub loker'}
          </label>
          <input
            id="nearby-hub-search"
            type="text"
            placeholder={
              language === 'en'
                ? 'Search campus, station, or mall...'
                : 'Cari kampus, stasiun, atau mall...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white rounded-xl pl-10 pr-11 py-3 text-sm text-gray-800 placeholder-gray-500 focus:ring-2 focus:ring-green-600"
          />
          {search.length > 0 && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={language === 'en' ? 'Clear search' : 'Hapus pencarian'}
              className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-gray-500 hover:text-gray-800 rounded-xl"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 px-4 py-4 space-y-3.5">
        {/* Category pills with live counts */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1" role="tablist" aria-label="Kategori hub">
          {categories.map(({ key, label, count }) => {
            const active = activeCategory === key
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(key)}
                className={`flex-shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'bg-green-700 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-gray-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Size availability filter row */}
        <div className="grid grid-cols-4 gap-1.5">
          {(['all', 'S', 'M', 'L'] as const).map((sz) => {
            const active = sizeFilter === sz
            return (
              <button
                key={sz}
                type="button"
                onClick={() => setSizeFilter(sz)}
                className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-colors text-center whitespace-nowrap ${
                  active
                    ? 'bg-green-50 border-green-700 text-green-800'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {sz === 'all' ? (language === 'en' ? 'All Sizes' : 'Semua') : `Size ${sz}`}
              </button>
            )
          })}
        </div>

        {/* Result counter, Reset & Sort toolbar */}
        {!loading && !fetchError && (
          <div className="flex items-center justify-between gap-2 text-xs text-gray-600">
            <div className="flex items-center gap-2 min-w-0">
              <span className="tabular-nums truncate">
                {language === 'en'
                  ? `${filtered.length} of ${hubs.length} hubs`
                  : `${filtered.length} dari ${hubs.length} hub`}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-green-700 font-bold hover:underline py-1 flex-shrink-0"
                >
                  {language === 'en' ? 'Reset' : 'Reset'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSortBy((prev) => (prev === 'nearest' ? 'most-available' : 'nearest'))}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center gap-1.5 transition-colors flex-shrink-0"
            >
              <ArrowUpDown size={13} aria-hidden="true" />
              <span>
                {sortBy === 'nearest'
                  ? language === 'en'
                    ? 'Nearest'
                    : 'Terdekat'
                  : language === 'en'
                  ? 'Most Free'
                  : 'Slot Terbanyak'}
              </span>
            </button>
          </div>
        )}

        {/* Hub list */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-600 gap-2">
            <Loader2 size={28} className="animate-spin text-green-700" aria-hidden="true" />
            <p className="text-sm font-semibold text-gray-800">
              {language === 'en' ? 'Loading locker hubs...' : 'Memuat daftar hub loker...'}
            </p>
            <p className="text-xs text-gray-500">
              {language === 'en' ? 'Checking real-time slot availability' : 'Memeriksa ketersediaan loker real-time'}
            </p>
          </div>
        ) : fetchError && hubs.length === 0 ? (
          <div className="text-center py-14 px-4 space-y-3 bg-rose-50/60 border border-rose-200 rounded-2xl">
            <AlertCircle size={28} className="text-rose-600 mx-auto" aria-hidden="true" />
            <p className="text-sm font-bold text-gray-900">
              {language === 'en' ? 'Failed to load locker hubs' : 'Gagal memuat daftar hub loker'}
            </p>
            <p className="text-xs text-gray-600 max-w-xs mx-auto">
              {language === 'en'
                ? 'Please check your internet connection and try again.'
                : 'Periksa koneksi internet Anda lalu coba muat ulang.'}
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="min-h-[44px] px-5 py-2.5 bg-green-700 text-white rounded-xl text-xs font-bold hover:bg-green-800 transition-colors inline-flex items-center gap-1.5"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{language === 'en' ? 'Try Again' : 'Coba Lagi'}</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14 px-4 space-y-2.5 bg-gray-50 border border-gray-200 rounded-2xl">
            <MapPin size={32} className="mx-auto text-gray-500" aria-hidden="true" />
            <p className="text-sm font-bold text-gray-800">
              {language === 'en' ? 'No matching locker hubs' : 'Tidak ada hub yang cocok'}
            </p>
            <p className="text-xs text-gray-600 max-w-xs mx-auto">
              {language === 'en'
                ? 'Try changing the category, locker size filter, or search keyword.'
                : 'Coba ubah kategori, filter ukuran loker, atau kata kunci pencarian Anda.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 min-h-[44px] px-5 py-2.5 bg-green-700 text-white rounded-xl text-xs font-bold hover:bg-green-800 transition-colors"
              >
                {language === 'en' ? 'Reset All Filters' : 'Reset Semua Filter'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3 pb-4">
            {filtered.map((hub) => {
              const isAvailable = hub.total_available > 0
              return (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => handleSelectHub(hub)}
                  className="w-full text-left bg-white border border-gray-200 rounded-2xl p-4 shadow-xs hover:border-green-300 hover:shadow-sm transition-all active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <p className="font-bold text-gray-900 text-sm truncate">{hub.name}</p>
                        <span
                          className={`flex-shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                            isAvailable
                              ? 'bg-green-100 text-green-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {isAvailable
                            ? `${hub.total_available} ${language === 'en' ? 'free' : 'tersedia'}`
                            : language === 'en'
                            ? 'Full'
                            : 'Penuh'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 mb-2 truncate">{hub.sub_location || hub.address}</p>
                      <div className="flex items-center gap-3 text-xs text-gray-600 flex-wrap tabular-nums">
                        <span className="bg-gray-100 text-gray-700 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                          {getCategoryTag(hub.category)}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin size={11} aria-hidden="true" />
                          {hub.distance_km ?? 0.1} km
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock size={11} aria-hidden="true" />
                          {hub.walk_minutes ?? 2} {language === 'en' ? 'min walk' : 'mnt jalan'}
                        </span>
                      </div>

                      {/* Live slot counts from lockers table */}
                      <div className="flex gap-2 mt-2.5">
                        {(['S', 'M', 'L'] as const).map((s) => {
                          const count = hub.slots[s]
                          const isHighlighted = sizeFilter === s && count > 0
                          return (
                            <span
                              key={s}
                              className={`text-[11px] px-2 py-0.5 rounded-lg font-medium tabular-nums ${
                                isHighlighted
                                  ? 'bg-green-700 text-white'
                                  : count > 0
                                  ? 'bg-gray-100 text-gray-700'
                                  : 'bg-rose-50 text-rose-700 line-through'
                              }`}
                            >
                              {s}:{' '}
                              <strong className={isHighlighted ? 'text-white' : count > 0 ? 'text-green-700' : 'text-rose-700'}>
                                {count}
                              </strong>
                            </span>
                          )
                        })}
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-gray-500 flex-shrink-0 mt-1" aria-hidden="true" />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

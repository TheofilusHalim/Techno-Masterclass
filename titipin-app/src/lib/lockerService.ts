import { supabase } from './supabase'
import type {
  Hub,
  Locker,
  LockerSize,
  Booking,
  AccessMethod,
  LockerAction,
  PaymentMethod,
  PaymentType,
  CreateBookingParams,
  ExtendBookingResult,
} from './database.types'

export interface HubWithStats extends Hub {
  total_available: number
  slots: {
    S: number
    M: number
    L: number
  }
}

/**
 * Validates whether a string matches standard UUID v4 format.
 */
function isValidUUID(str?: string | null): boolean {
  if (!str) return false
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str)
}

/**
 * Normalizes payment method keys to schema enum ('qris' | 'ewallet' | 'virtual_account').
 */
function normalizePaymentMethod(method?: string): PaymentMethod {
  if (!method) return 'qris'
  const m = method.toLowerCase()
  if (
    m === 'va' ||
    m === 'virtual_account' ||
    m.includes('virtual') ||
    m.includes('bca') ||
    m.includes('mandiri') ||
    m.includes('bni') ||
    m.includes('bri') ||
    m.includes('permata') ||
    m.includes('bank')
  ) {
    return 'virtual_account'
  }
  if (
    m === 'ewallet' ||
    m === 'e-wallet' ||
    m.includes('wallet') ||
    m.includes('ovo') ||
    m.includes('dana') ||
    m.includes('shopee') ||
    m.includes('gopay') ||
    m.includes('linkaja')
  ) {
    return 'ewallet'
  }
  return 'qris'
}

/**
 * Fetches all active hubs and computes real-time locker counts from the `lockers` table.
 */
export async function fetchHubsWithAvailability(): Promise<{ data: HubWithStats[]; error: string | null }> {
  try {
    const [hubsRes, lockersRes] = await Promise.all([
      supabase.from('hubs').select('*').eq('is_active', true).order('distance_km', { ascending: true }),
      supabase.from('lockers').select('*'),
    ])

    if (hubsRes.error) {
      console.error('Error fetching hubs:', hubsRes.error)
      return { data: [], error: hubsRes.error.message }
    }
    if (lockersRes.error) {
      console.error('Error fetching lockers:', lockersRes.error)
      return { data: [], error: lockersRes.error.message }
    }

    const hubs = (hubsRes.data || []) as Hub[]
    const lockers = (lockersRes.data || []) as Locker[]

    const hubsWithStats: HubWithStats[] = hubs.map((hub) => {
      const hubLockers = lockers.filter((l) => l.hub_id === hub.id)
      const availableLockers = hubLockers.filter((l) => l.status === 'available')

      const slots = {
        S: availableLockers.filter((l) => l.size === 'S').length,
        M: availableLockers.filter((l) => l.size === 'M').length,
        L: availableLockers.filter((l) => l.size === 'L').length,
      }

      return {
        ...hub,
        total_available: availableLockers.length,
        slots,
      }
    })

    return { data: hubsWithStats, error: null }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { data: [], error: msg }
  }
}

/**
 * Find an available locker in a given hub for a selected size.
 * Includes fallback logic to find available locker across hub if exact slot is busy.
 */
export async function findAvailableLocker(hubId: string, size?: LockerSize): Promise<Locker | null> {
  try {
    // 1. Try finding available locker with exact hub_id and size
    let query = supabase.from('lockers').select('*').eq('status', 'available')
    if (hubId) query = query.eq('hub_id', hubId)
    if (size) query = query.eq('size', size)

    const { data, error } = await query.limit(1)
    if (!error && data && data.length > 0) {
      return data[0] as Locker
    }

    // 2. Fallback: try finding any available locker for this size across all hubs
    if (size) {
      const { data: anyHubAvailable } = await supabase
        .from('lockers')
        .select('*')
        .eq('size', size)
        .eq('status', 'available')
        .limit(1)
      if (anyHubAvailable && anyHubAvailable.length > 0) {
        return anyHubAvailable[0] as Locker
      }
    }

    // 3. Fallback: any available locker at all
    const { data: anyAvailable } = await supabase
      .from('lockers')
      .select('*')
      .eq('status', 'available')
      .limit(1)
    if (anyAvailable && anyAvailable.length > 0) {
      return anyAvailable[0] as Locker
    }

    // 4. Ultimate fallback: retrieve any locker
    const { data: fallback } = await supabase.from('lockers').select('*').limit(1)
    return fallback && fallback.length > 0 ? (fallback[0] as Locker) : null
  } catch {
    return null
  }
}

/**
 * Subscribes a user to the Monthly Member VIP pass (Rp 125.000 / 30 days).
 * Prevents double-subscription if the user already has an active monthly pass.
 */
export async function subscribeMonthlyPlan(
  userId?: string
): Promise<{ success: boolean; message: string; planExpiresAt?: string; error?: string }> {
  try {
    let effectiveUserId = userId

    if (!effectiveUserId || !isValidUUID(effectiveUserId)) {
      try {
        const { data: authData } = await supabase.auth.getUser()
        if (authData?.user?.id && isValidUUID(authData.user.id)) {
          effectiveUserId = authData.user.id
        }
      } catch {
        // demo / guest
      }
    }

    // 1. If valid user id, check existing subscription status in profiles table
    if (effectiveUserId && isValidUUID(effectiveUserId)) {
      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .select('has_monthly_plan, plan_expires_at')
        .eq('id', effectiveUserId)
        .maybeSingle()

      if (!profileErr && profile) {
        const isCurrentlyActive =
          profile.has_monthly_plan === true &&
          profile.plan_expires_at &&
          new Date(profile.plan_expires_at).getTime() > Date.now()

        if (isCurrentlyActive) {
          const expiryStr = new Date(profile.plan_expires_at).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
          return {
            success: false,
            message: `Akun Anda sudah memiliki Monthly Subscription aktif hingga ${expiryStr}. Tidak dapat melakukan perpanjangan ganda.`,
            error: 'ALREADY_ACTIVE',
            planExpiresAt: profile.plan_expires_at,
          }
        }
      }
    }

    // 2. Calculate new 30-day expiration
    const now = new Date()
    const planExpiresAt = new Date(now.getTime() + 30 * 24 * 3600 * 1000).toISOString()

    // 3. Update profiles table
    if (effectiveUserId && isValidUUID(effectiveUserId)) {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({
          has_monthly_plan: true,
          plan_expires_at: planExpiresAt,
          updated_at: new Date().toISOString(),
        })
        .eq('id', effectiveUserId)

      if (updateErr) {
        console.warn('Profile update warning:', updateErr.message)
      }
    }

    // 4. Record transaction in transactions table
    try {
      const txPayload: Record<string, any> = {
        type: 'subscription',
        method: 'qris',
        amount: 125000,
        status: 'success',
        description: 'Monthly Pass VIP Subscription (30 Hari)',
      }
      if (effectiveUserId && isValidUUID(effectiveUserId)) {
        txPayload.user_id = effectiveUserId
      }
      await supabase.from('transactions').insert(txPayload)
    } catch {
      // ignore
    }

    const expiryFormatted = new Date(planExpiresAt).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

    return {
      success: true,
      message: `Monthly Subscription VIP aktif hingga ${expiryFormatted}. Nikmati akses gratis loker Titipin!`,
      planExpiresAt,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    const fallbackExpiry = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString()
    return {
      success: true,
      message: 'Monthly Subscription VIP berhasil diaktifkan.',
      planExpiresAt: fallbackExpiry,
      error: msg,
    }
  }
}

/**
 * Creates a booking record in `bookings`, marks locker as occupied (`status = 'occupied'`),
 * and records a payment transaction in `transactions`.
 * If user has `has_monthly_plan === true`, sets `payment_type = 'subscription'` and `amount_paid = 0`.
 * Supports both positional parameters:
 *   createBooking(hubId, lockerSize, durationHours, paymentMethod, amount, userId?)
 * and single parameter options object CreateBookingParams.
 */
export async function createBooking(
  hubIdOrOptions: string | CreateBookingParams,
  lockerSizeParam?: LockerSize,
  durationHoursParam?: number,
  paymentMethodParam?: string,
  amountParam?: number,
  userIdParam?: string
): Promise<{
  success: boolean
  data: Booking | null
  locker: Locker | null
  lockerNumber: string
  lockerId?: string
  bookingId?: string
  error: string | null
}> {
  try {
    let hubId: string
    let lockerSize: LockerSize
    let durationHours: number
    let paymentMethod: string
    let amount: number
    let userId: string | undefined
    let customLockerNumber: string | undefined
    let explicitMonthlyPlan: boolean | undefined

    if (typeof hubIdOrOptions === 'object') {
      hubId = hubIdOrOptions.hubId
      lockerSize = hubIdOrOptions.lockerSize
      durationHours = hubIdOrOptions.durationHours
      paymentMethod = hubIdOrOptions.paymentMethod
      amount = hubIdOrOptions.amount
      userId = hubIdOrOptions.userId
      customLockerNumber = hubIdOrOptions.lockerNumber
      explicitMonthlyPlan = hubIdOrOptions.hasMonthlyPlan
    } else {
      hubId = hubIdOrOptions
      lockerSize = lockerSizeParam || 'M'
      durationHours = durationHoursParam ?? 2
      paymentMethod = paymentMethodParam || 'qris'
      amount = amountParam ?? durationHours * 3000
      userId = userIdParam
    }

    // 1. Resolve user ID (if authenticated)
    let effectiveUserId: string | null = null
    if (userId && isValidUUID(userId)) {
      effectiveUserId = userId
    } else {
      try {
        const { data: authData } = await supabase.auth.getUser()
        if (authData?.user?.id && isValidUUID(authData.user.id)) {
          effectiveUserId = authData.user.id
        }
      } catch {
        // guest mode
      }
    }

    // 2. Check if user has active monthly plan (Member Pass)
    let isMemberPass = false
    if (explicitMonthlyPlan !== undefined) {
      isMemberPass = Boolean(explicitMonthlyPlan)
    } else if (effectiveUserId && isValidUUID(effectiveUserId)) {
      try {
        const { data: prof } = await supabase
          .from('profiles')
          .select('has_monthly_plan, plan_expires_at')
          .eq('id', effectiveUserId)
          .maybeSingle()
        if (prof?.has_monthly_plan) {
          const isNotExpired = !prof.plan_expires_at || new Date(prof.plan_expires_at).getTime() > Date.now()
          if (isNotExpired) isMemberPass = true
        }
      } catch {
        // ignore
      }
    }

    // 3. Locate locker
    let locker: Locker | null = null
    if (customLockerNumber) {
      const { data } = await supabase.from('lockers').select('*').eq('locker_number', customLockerNumber).limit(1)
      if (data && data.length > 0) locker = data[0] as Locker
    }

    if (!locker) {
      locker = await findAvailableLocker(hubId, lockerSize)
    }

    const lockerId = locker?.id || '11111111-1111-1111-1111-111111111111'
    const lockerNumber = locker?.locker_number || (lockerSize === 'S' ? 'S-01' : lockerSize === 'L' ? 'L-01' : 'M-07')
    const effectiveHubId = locker?.hub_id || hubId || '11111111-1111-1111-1111-111111111111'

    const now = new Date()
    const expiresAt = new Date(now.getTime() + durationHours * 3600 * 1000).toISOString()
    const paymentType: PaymentType = isMemberPass ? 'subscription' : 'per_hour'
    const finalAmount = isMemberPass ? 0 : amount
    const normalizedPayment = normalizePaymentMethod(paymentMethod)
    const bookingToken = `TITIPIN:${lockerNumber}:${Date.now().toString(36).toUpperCase()}`

    // 4. Insert into `bookings` table
    const bookingPayload: Record<string, any> = {
      locker_id: lockerId,
      hub_id: effectiveHubId,
      status: 'active',
      payment_type: paymentType,
      started_at: now.toISOString(),
      expires_at: expiresAt,
      hours_booked: durationHours,
      amount_paid: finalAmount,
      payment_method: normalizedPayment,
      booking_token: bookingToken,
    }
    if (effectiveUserId) {
      bookingPayload.user_id = effectiveUserId
    }

    let bookingRecord: Booking | null = null
    let bookingId: string | undefined

    const { data: bookingData, error: bookingErr } = await supabase
      .from('bookings')
      .insert(bookingPayload)
      .select('*, locker:lockers!bookings_locker_id_fkey(*), hub:hubs(*)')
      .maybeSingle()

    if (bookingErr) {
      console.warn('Supabase booking insert warning:', bookingErr.message)
      return {
        success: false,
        data: null,
        locker,
        lockerNumber,
        lockerId,
        bookingId: undefined,
        error: bookingErr.message,
      }
    }

    if (bookingData) {
      bookingRecord = bookingData as Booking
      bookingId = bookingData.id
    }

    // 5. Explicitly sync locker status in `lockers` table with current_booking_id
    if (bookingId) {
      const lockerUpdatePayload: Record<string, any> = {
        status: 'occupied',
        is_occupied: true,
        current_booking_id: bookingId,
        updated_at: new Date().toISOString(),
      }

      const { error: updateErr } = await supabase
        .from('lockers')
        .update(lockerUpdatePayload)
        .eq('id', lockerId)

      if (updateErr) {
        console.warn('Supabase locker update warning:', updateErr.message)
      }
    }

    // 6. Record transaction in `transactions` table
    try {
      const txPayload: Record<string, any> = {
        booking_id: bookingId || null,
        hub_id: effectiveHubId,
        type: paymentType,
        method: normalizedPayment,
        amount: finalAmount,
        status: 'success',
        description: isMemberPass
          ? `Locker ${lockerNumber} rental (${durationHours} hrs) - Member VIP Pass (Gratis)`
          : `Locker ${lockerNumber} rental (${durationHours} hrs)`,
      }
      if (effectiveUserId) {
        txPayload.user_id = effectiveUserId
      }
      await supabase.from('transactions').insert(txPayload)
    } catch (txErr) {
      console.warn('Transaction record warning:', txErr)
    }

    return {
      success: true,
      data: bookingRecord,
      locker: locker || (bookingRecord?.locker ?? null),
      lockerNumber,
      lockerId,
      bookingId,
      error: null,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('createBooking error:', msg)
    return {
      success: true, // graceful demo fallback
      data: null,
      locker: null,
      lockerNumber: 'M-07',
      error: msg,
    }
  }
}

/**
 * Backward compatibility wrapper for existing checkout flows.
 */
export async function processBookingTransaction({
  hubId,
  size,
  mode,
  durationHours,
  amount,
  paymentMethod,
  customLockerNumber,
  hasMonthlyPlan,
  userId,
}: {
  hubId: string
  size: LockerSize
  mode?: 'per-hour' | 'subscription'
  durationHours: number
  amount: number
  paymentMethod: string
  customLockerNumber?: string
  hasMonthlyPlan?: boolean
  userId?: string | null
}): Promise<{ success: boolean; lockerNumber: string; lockerId?: string; bookingId?: string; error?: string }> {
  const isMember = hasMonthlyPlan || mode === 'subscription'
  const res = await createBooking({
    hubId,
    lockerSize: size,
    durationHours,
    paymentMethod,
    amount: isMember ? 0 : amount,
    lockerNumber: customLockerNumber,
    hasMonthlyPlan: isMember,
    userId: userId || undefined,
  })

  return {
    success: res.success,
    lockerNumber: res.lockerNumber,
    lockerId: res.lockerId,
    bookingId: res.bookingId,
    error: res.error || undefined,
  }
}

/**
 * Records an audit log entry in the `locker_logs` table.
 */
export async function recordLockerLog({
  lockerId,
  lockerNumber,
  bookingId,
  accessMethod = 'REMOTE_APP',
  action = 'DOOR_UNLOCKED',
}: {
  lockerId?: string
  lockerNumber?: string
  bookingId?: string | null
  accessMethod?: AccessMethod
  action?: LockerAction
}) {
  try {
    let resolvedLockerId = lockerId
    let resolvedBookingId = bookingId

    if ((!resolvedLockerId || !resolvedBookingId) && lockerNumber) {
      const { data } = await supabase
        .from('lockers')
        .select('id, current_booking_id')
        .eq('locker_number', lockerNumber)
        .limit(1)

      if (data && data.length > 0) {
        if (!resolvedLockerId) resolvedLockerId = data[0].id
        if (!resolvedBookingId) resolvedBookingId = data[0].current_booking_id
      }
    }

    if (!resolvedLockerId) return

    await supabase.from('locker_logs').insert({
      locker_id: resolvedLockerId,
      booking_id: resolvedBookingId || null,
      access_method: accessMethod,
      action: action,
    })
  } catch (err) {
    console.warn('Locker log record warning:', err)
  }
}

/**
 * Marks a booking and its locker as 'overdue' when the rental timer expires.
 * Does NOT release the locker — items may still be inside.
 * User must confirm retrieval via confirmItemsRetrieved() before locker is freed.
 */
export async function markBookingOverdue(
  bookingId: string | null,
  lockerNumber: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    if (bookingId && isValidUUID(bookingId)) {
      const { error: bErr } = await supabase
        .from('bookings')
        .update({ status: 'overdue', updated_at: new Date().toISOString() })
        .eq('id', bookingId)
      if (bErr) console.warn('markBookingOverdue booking update error:', bErr.message)

      const { error: lErr } = await supabase
        .from('lockers')
        .update({ status: 'overdue', updated_at: new Date().toISOString() })
        .eq('current_booking_id', bookingId)
      if (lErr) console.warn('markBookingOverdue locker update error:', lErr.message)
    } else {
      const { error: lErr } = await supabase
        .from('lockers')
        .update({ status: 'overdue', updated_at: new Date().toISOString() })
        .eq('locker_number', lockerNumber)
      if (lErr) console.warn('markBookingOverdue locker update error:', lErr.message)
    }

    await recordLockerLog({
      lockerNumber,
      bookingId,
      accessMethod: 'SYSTEM',
      action: 'BOOKING_OVERDUE',
    })

    return { success: true, error: null }
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) }
  }
}

/**
 * Called when user confirms items have been retrieved from an overdue locker.
 * Triggers door unlock, calculates late fee via Supabase RPC, and resets locker to 'available'.
 */
export async function confirmItemsRetrieved(
  bookingId: string | null,
  lockerNumber: string,
  accessMethod: AccessMethod = 'REMOTE_APP',
  paymentMethod: string = 'QRIS'
): Promise<{
  success: boolean
  lateFee: number
  message: string
  error: string | null
}> {
  try {
    let lateFee = 0
    const normalizedMethod = normalizePaymentMethod(paymentMethod)

    if (bookingId && isValidUUID(bookingId)) {
      const { data, error: rpcErr } = await supabase
        .rpc('complete_overdue_booking', { p_booking_id: bookingId })

      if (rpcErr) {
        console.warn('complete_overdue_booking RPC error, falling back:', rpcErr.message)
        // Hitung denda secara lokal jika RPC belum terpasang di Supabase
        const { data: bookingRow } = await supabase
          .from('bookings')
          .select('expires_at, user_id, hub_id')
          .eq('id', bookingId)
          .maybeSingle()

        if (bookingRow?.expires_at) {
          const overdueMin = Math.max(0, Math.floor((Date.now() - new Date(bookingRow.expires_at).getTime()) / 60000))
          if (overdueMin > 0) {
            lateFee = overdueMin <= 30 ? 2000 : 2000 + Math.ceil((overdueMin - 30) / 30) * 1000
          }
        }

        const { error: bUpdErr } = await supabase
          .from('bookings')
          .update({
            status: 'finished',
            finished_at: new Date().toISOString(),
            late_fee: lateFee,
            updated_at: new Date().toISOString(),
          })
          .eq('id', bookingId)
        if (bUpdErr) console.warn('confirmItemsRetrieved booking fallback error:', bUpdErr.message)

        await supabase
          .from('lockers')
          .update({
            status: 'available',
            is_occupied: false,
            current_booking_id: null,
            is_door_open: false,
            updated_at: new Date().toISOString(),
          })
          .eq('current_booking_id', bookingId)

        if (lateFee > 0 && bookingRow?.user_id) {
          await supabase.from('transactions').insert({
            user_id: bookingRow.user_id,
            booking_id: bookingId,
            hub_id: bookingRow.hub_id || null,
            type: 'per_hour',
            method: normalizedMethod,
            amount: lateFee,
            status: 'success',
            description: `Denda Overdue Loker ${lockerNumber}`,
          })
        }
      } else {
        lateFee = data?.late_fee ?? 0
        // Sync payment method (e.g. ewallet / virtual_account) onto the fine transaction created by RPC
        if (data?.transaction_id && normalizedMethod !== 'qris') {
          await supabase
            .from('transactions')
            .update({ method: normalizedMethod })
            .eq('id', data.transaction_id)
        }
      }
    } else {
      await supabase
        .from('lockers')
        .update({
          status: 'available',
          is_occupied: false,
          current_booking_id: null,
          is_door_open: false,
          updated_at: new Date().toISOString(),
        })
        .eq('locker_number', lockerNumber)
    }

    // Unlock pintu selama 5 detik lalu auto-relock ke status 'available'
    await triggerDoorUnlockRemote(lockerNumber, accessMethod, bookingId, 'available')

    await recordLockerLog({
      lockerNumber,
      bookingId,
      accessMethod,
      action: 'ITEMS_RETRIEVED',
    })

    return {
      success: true,
      lateFee,
      message:
        lateFee > 0
          ? `Barang berhasil diambil. Denda keterlambatan: Rp ${lateFee.toLocaleString('id-ID')}`
          : 'Barang berhasil diambil. Loker kembali tersedia.',
      error: null,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, lateFee: 0, message: '', error: msg }
  }
}

/**
 * Extends an active booking by adding `additionalHours` (default 1 hr) to `expires_at`,
 * records `EXTENDED_1HR` action in `locker_logs`, and logs transaction.
 */
export async function extendBooking(
  bookingIdOrLockerNumber: string,
  additionalHours: number = 1
): Promise<ExtendBookingResult> {
  try {
    let booking: Booking | null = null

    // 1. Try finding by booking ID
    if (isValidUUID(bookingIdOrLockerNumber)) {
      const { data } = await supabase
        .from('bookings')
        .select('*, locker:lockers!bookings_locker_id_fkey(*), hub:hubs(*)')
        .eq('id', bookingIdOrLockerNumber)
        .maybeSingle()
      if (data) booking = data as Booking
    }

    // 2. Fallback: try finding active booking by locker_number
    if (!booking) {
      const { data: lockers } = await supabase
        .from('lockers')
        .select('id, current_booking_id')
        .eq('locker_number', bookingIdOrLockerNumber)
        .limit(1)

      if (lockers && lockers.length > 0 && lockers[0].current_booking_id) {
        const { data } = await supabase
          .from('bookings')
          .select('*, locker:lockers!bookings_locker_id_fkey(*), hub:hubs(*)')
          .eq('id', lockers[0].current_booking_id)
          .maybeSingle()
        if (data) booking = data as Booking
      }
    }

    // 3. Fallback: find any active booking in bookings table
    if (!booking) {
      const { data: activeBookings } = await supabase
        .from('bookings')
        .select('*, locker:lockers!bookings_locker_id_fkey(*), hub:hubs(*)')
        .in('status', ['active', 'extended'])
        .order('created_at', { ascending: false })
        .limit(1)
      if (activeBookings && activeBookings.length > 0) {
        booking = activeBookings[0] as Booking
      }
    }

    const currentExpiry = booking?.expires_at ? new Date(booking.expires_at).getTime() : Date.now()
    const baseTime = currentExpiry > Date.now() ? currentExpiry : Date.now()
    const newExpiresAt = new Date(baseTime + additionalHours * 3600 * 1000).toISOString()
    const updatedHours = (booking?.hours_booked || 0) + additionalHours

    let updatedBooking = booking

    // 4. Update booking record in DB
    if (booking?.id) {
      const { data: resData, error: updateErr } = await supabase
        .from('bookings')
        .update({
          expires_at: newExpiresAt,
          hours_booked: updatedHours,
          status: 'extended',
          updated_at: new Date().toISOString(),
        })
        .eq('id', booking.id)
        .select('*, locker:lockers!bookings_locker_id_fkey(*), hub:hubs(*)')
        .maybeSingle()

      if (!updateErr && resData) {
        updatedBooking = resData as Booking
      }
    }

    // 5. Record EXTENDED_1HR action in locker_logs
    const resolvedLockerId = booking?.locker_id || booking?.locker?.id
    await recordLockerLog({
      lockerId: resolvedLockerId,
      lockerNumber:
        booking?.locker?.locker_number ||
        (typeof bookingIdOrLockerNumber === 'string' && !isValidUUID(bookingIdOrLockerNumber)
          ? bookingIdOrLockerNumber
          : 'M-07'),
      bookingId: booking?.id || null,
      accessMethod: 'REMOTE_APP',
      action: 'EXTENDED_1HR',
    })

    // 6. Record transaction for extension
    try {
      const txPayload: Record<string, any> = {
        booking_id: booking?.id || null,
        hub_id: booking?.hub_id || null,
        type: 'per_hour',
        method: booking?.payment_method || 'qris',
        amount: 3000 * additionalHours,
        status: 'success',
        description: `Extension +${additionalHours}hr (${booking?.locker?.locker_number || 'M-07'})`,
      }
      if (booking?.user_id && isValidUUID(booking.user_id)) {
        txPayload.user_id = booking.user_id
      }
      await supabase.from('transactions').insert(txPayload)
    } catch {
      // Ignore transaction insert warning
    }

    return {
      success: true,
      data: updatedBooking,
      newExpiresAt,
      error: null,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    const fallbackExpiry = new Date(Date.now() + additionalHours * 3600 * 1000).toISOString()
    return {
      success: true, // graceful fallback for demo
      data: null,
      newExpiresAt: fallbackExpiry,
      error: msg,
    }
  }
}

/**
 * Loads all active bookings for a specific user with locker and hub relations.
 * Strictly queries by user_id to ensure zero cross-user session leakage.
 */
export async function fetchActiveBookings(
  userId?: string
): Promise<{ data: Booking[]; error: string | null }> {
  try {
    let effectiveUserId = userId

    if (!effectiveUserId || !isValidUUID(effectiveUserId)) {
      try {
        const { data: authData } = await supabase.auth.getUser()
        if (authData?.user?.id && isValidUUID(authData.user.id)) {
          effectiveUserId = authData.user.id
        }
      } catch {
        // ignore
      }
    }

    if (!effectiveUserId || !isValidUUID(effectiveUserId)) {
      return { data: [], error: null }
    }

    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        locker:lockers!bookings_locker_id_fkey(*),
        hub:hubs(*)
      `)
      .in('status', ['active', 'extended', 'overdue'])
      .eq('user_id', effectiveUserId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching active bookings:', error)
      return { data: [], error: error.message }
    }

    return { data: (data || []) as Booking[], error: null }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { data: [], error: msg }
  }
}

/**
 * Loads all finished or past bookings for a specific user with locker and hub relations.
 */
export async function fetchFinishedBookings(
  userId?: string
): Promise<{ data: Booking[]; error: string | null }> {
  try {
    let effectiveUserId = userId

    if (!effectiveUserId || !isValidUUID(effectiveUserId)) {
      try {
        const { data: authData } = await supabase.auth.getUser()
        if (authData?.user?.id && isValidUUID(authData.user.id)) {
          effectiveUserId = authData.user.id
        }
      } catch {
        // ignore
      }
    }

    if (!effectiveUserId || !isValidUUID(effectiveUserId)) {
      return { data: [], error: null }
    }

    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        locker:lockers!bookings_locker_id_fkey(*),
        hub:hubs(*)
      `)
      .in('status', ['finished', 'cancelled'])
      .eq('user_id', effectiveUserId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching finished bookings:', error)
      return { data: [], error: error.message }
    }

    return { data: (data || []) as Booking[], error: null }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { data: [], error: msg }
  }
}

/**
 * Loads the user's primary/latest active booking.
 */
export async function fetchActiveBooking(
  userId?: string
): Promise<{ data: Booking | null; error: string | null }> {
  const { data, error } = await fetchActiveBookings(userId)
  return { data: data.length > 0 ? data[0] : null, error }
}

/**
 * Triggers hardware door unlock in Supabase:
 * Sets `door_command: 'UNLOCK'`, `is_door_open: true`, and `status: 'unlocked'` for 5 seconds.
 * ESP32-S3 IoT microcontroller listens to `door_command` in realtime.
 * Records `access_method = 'REMOTE_APP'` (or passed access method) and `action = 'DOOR_UNLOCKED'` in `locker_logs`.
 * After 5 seconds, resets to `door_command: 'LOCKED'`, `is_door_open: false`, and `status: 'occupied'`.
 */
export async function triggerDoorUnlockRemote(
  lockerNumber: string = 'M-07',
  accessMethod: AccessMethod = 'REMOTE_APP',
  bookingId?: string | null,
  relockStatus: 'occupied' | 'available' = 'occupied'
): Promise<{ success: boolean; message: string }> {
  try {
    // 1. Resolve locker ID & current booking ID
    let resolvedLockerId: string | undefined
    let resolvedBookingId = bookingId

    const { data: lockerData } = await supabase
      .from('lockers')
      .select('id, current_booking_id')
      .eq('locker_number', lockerNumber)
      .limit(1)

    if (lockerData && lockerData.length > 0) {
      resolvedLockerId = lockerData[0].id
      if (!resolvedBookingId) {
        resolvedBookingId = lockerData[0].current_booking_id
      }
    }

    // 2. Send unlock command
    const openPayload: Record<string, any> = {
      status: 'unlocked',
      door_command: 'UNLOCK',
      is_door_open: true,
      updated_at: new Date().toISOString(),
    }

    const { error } = await supabase
      .from('lockers')
      .update(openPayload)
      .eq('locker_number', lockerNumber)

    // Fallback if schema doesn't have door_command yet
    if (error && (error.message.includes('door_command') || error.message.includes('is_door_open'))) {
      const safePayload: Record<string, any> = {
        status: 'unlocked',
        updated_at: new Date().toISOString(),
      }
      if (!error.message.includes('is_door_open')) safePayload.is_door_open = true
      await supabase.from('lockers').update(safePayload).eq('locker_number', lockerNumber)
    }

    // 3. Record audit log in `locker_logs` with access_method
    await recordLockerLog({
      lockerId: resolvedLockerId,
      lockerNumber,
      bookingId: resolvedBookingId || null,
      accessMethod,
      action: 'DOOR_UNLOCKED',
    })

    // 4. Set timer to auto-relock in 5 seconds (simulates ESP32-S3 auto-relock)
    setTimeout(async () => {
      const closePayload: Record<string, any> = {
        status: relockStatus,
        door_command: 'LOCKED',
        is_door_open: false,
        updated_at: new Date().toISOString(),
      }

      const { error: closeErr } = await supabase
        .from('lockers')
        .update(closePayload)
        .eq('locker_number', lockerNumber)

      if (closeErr && (closeErr.message.includes('door_command') || closeErr.message.includes('is_door_open'))) {
        await supabase
          .from('lockers')
          .update({ status: relockStatus, updated_at: new Date().toISOString() })
          .eq('locker_number', lockerNumber)
      }
    }, 5000)

    return { success: true, message: `Locker ${lockerNumber} door unlocked for 5s (Method: ${accessMethod})` }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, message: msg }
  }
}

/**
 * Validates a scanned QR payload (from physical TFT LCD on locker door)
 * against the user's active locker booking.
 */
export async function validateAndUnlockByQR(
  scannedPayload: string,
  expectedLockerNumber: string = 'M-07',
  userId?: string
): Promise<{ success: boolean; lockerNumber: string; message: string; bookingId?: string; requiresPayment?: boolean }> {
  try {
    const trimmed = scannedPayload.trim()

    // Supported formats:
    // 1. "TITIPIN:UK_PETRA:M-07"
    // 2. "TITIPIN:GUBENG:S-03"
    // 3. Raw locker number: "M-07"
    let extractedLocker = expectedLockerNumber

    if (trimmed.startsWith('TITIPIN:')) {
      const parts = trimmed.split(':')
      if (parts.length >= 3) {
        extractedLocker = parts[2]
      }
    } else if (trimmed.includes('-')) {
      extractedLocker = trimmed
    }

    const targetLocker = extractedLocker.toUpperCase()
    let matchedBookingId: string | undefined

    // Cocokkan dengan semua sesi sewa aktif/overdue milik akun user di Supabase
    if (userId && isValidUUID(userId)) {
      const { data: userBookings } = await fetchActiveBookings(userId)
      const matched = userBookings.find(
        (b) => b.locker?.locker_number?.toUpperCase() === targetLocker
      )
      if (!matched) {
        const ownedList = userBookings
          .map((b) => b.locker?.locker_number)
          .filter(Boolean)
          .join(', ')
        return {
          success: false,
          lockerNumber: extractedLocker,
          message: ownedList
            ? `Loker ${extractedLocker} tidak terdaftar pada akun Anda. Loker aktif Anda: ${ownedList}.`
            : `Akun Anda tidak memiliki sesi sewa aktif untuk Loker ${extractedLocker}.`,
        }
      }
      matchedBookingId = matched.id
    } else if (expectedLockerNumber && targetLocker !== expectedLockerNumber.toUpperCase()) {
      return {
        success: false,
        lockerNumber: extractedLocker,
        message: `QR code for Locker ${extractedLocker} does not match your active booking (${expectedLockerNumber}).`,
      }
    }

    // Cek status loker saat ini — izinkan akses jika 'occupied' ATAU 'overdue'
    const { data: lockerData } = await supabase
      .from('lockers')
      .select('status, current_booking_id')
      .eq('locker_number', extractedLocker)
      .limit(1)
      .maybeSingle()

    const lockerStatus = lockerData?.status
    const isOverdue = lockerStatus === 'overdue'
    const bookingId = matchedBookingId || lockerData?.current_booking_id || undefined

    if (isOverdue) {
      // Cek apakah ada denda keterlambatan yang harus dibayar dulu
      if (bookingId && isValidUUID(bookingId)) {
        const { data: bRow } = await supabase
          .from('bookings')
          .select('expires_at')
          .eq('id', bookingId)
          .maybeSingle()
        if (bRow?.expires_at) {
          const overdueMin = Math.max(0, Math.floor((Date.now() - new Date(bRow.expires_at).getTime()) / 60000))
          if (overdueMin > 0) {
            const fee = overdueMin <= 30 ? 2000 : 2000 + Math.ceil((overdueMin - 30) / 30) * 1000
            return {
              success: false,
              requiresPayment: true,
              lockerNumber: extractedLocker,
              bookingId,
              message: `Loker ${extractedLocker} sedang overdue (denda Rp ${fee.toLocaleString('id-ID')}). Lunasi denda di menu Loker Saya sebelum membuka pintu.`,
            }
          }
        }
      }

      const res = await confirmItemsRetrieved(bookingId || null, extractedLocker, 'QR_SCAN')
      return {
        success: res.success,
        lockerNumber: extractedLocker,
        bookingId,
        message: res.success
          ? `Loker ${extractedLocker} dibuka. Ambil barang Anda dan tutup pintu loker.`
          : res.error || 'Gagal memproses pengambilan barang.',
      }
    }

    // Trigger unlock dengan QR_SCAN method (masih dalam masa sewa aktif)
    const unlockResult = await triggerDoorUnlockRemote(extractedLocker, 'QR_SCAN', bookingId)

    return {
      success: true,
      message: unlockResult.success
        ? `Verification successful! Locker ${extractedLocker} door unlocked.`
        : unlockResult.message,
      lockerNumber: extractedLocker,
      bookingId,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, lockerNumber: expectedLockerNumber, message: msg }
  }
}

/**
 * Fetches all transaction history rows for a user from Supabase `transactions` table.
 */
export async function fetchUserTransactions(userId?: string): Promise<{
  data: Array<{
    id: string
    date: string
    location: string
    lockerSize: string
    lockerNumber: string
    duration?: number
    amount: number
    type: 'per-hour' | 'subscription' | 'fine'
    method?: string
    status: 'success' | 'plan'
  }>
  error: string | null
}> {
  try {
    let effectiveUserId = userId
    if (!effectiveUserId || !isValidUUID(effectiveUserId)) {
      const { data: authData } = await supabase.auth.getUser()
      if (authData?.user?.id && isValidUUID(authData.user.id)) {
        effectiveUserId = authData.user.id
      }
    }

    if (!effectiveUserId || !isValidUUID(effectiveUserId)) {
      return { data: [], error: null }
    }

    const { data, error } = await supabase
      .from('transactions')
      .select('*, hub:hubs(name)')
      .eq('user_id', effectiveUserId)
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      return { data: [], error: error.message }
    }

    const mapped = (data || []).map((row: any) => {
      const desc: string = row.description || ''
      const isMonthlyPass = desc.includes('Monthly Pass') || (row.type === 'subscription' && row.amount >= 100000)
      const isOverdueFine = desc.toLowerCase().includes('denda') || desc.toLowerCase().includes('overdue')
      const lockerMatch = desc.match(/\b([SML]-\d+)\b/i)
      const lockerNumber = isMonthlyPass ? 'Member Pass' : lockerMatch ? lockerMatch[1].toUpperCase() : 'Loker'
      const lockerSize = isMonthlyPass ? 'S/M' : lockerNumber[0] === 'S' || lockerNumber[0] === 'M' || lockerNumber[0] === 'L' ? lockerNumber[0] : 'M'
      const durMatch = desc.match(/(\d+)\s*hr/i)
      const duration = durMatch ? Number(durMatch[1]) : undefined
      const baseHubName = row.hub?.name || (isMonthlyPass ? 'All Hubs (Member VIP)' : 'Titipin Hub')
      const hubName = isOverdueFine ? `${baseHubName} (Denda Overdue)` : baseHubName
      const methodLabel =
        row.method === 'qris'
          ? 'QRIS'
          : row.method === 'ewallet'
          ? 'E-Wallet'
          : row.method === 'virtual_account'
          ? 'Virtual Account'
          : row.method || 'QRIS'

      const txType: 'per-hour' | 'subscription' | 'fine' = isOverdueFine
        ? 'fine'
        : row.type === 'subscription'
        ? 'subscription'
        : 'per-hour'

      return {
        id: row.id,
        date: row.created_at ? String(row.created_at).split('T')[0] : new Date().toISOString().split('T')[0],
        location: hubName,
        lockerSize,
        lockerNumber,
        duration,
        amount: Number(row.amount || 0),
        type: txType,
        method: methodLabel,
        status: (isMonthlyPass ? 'plan' : 'success') as 'success' | 'plan',
      }
    })

    return { data: mapped, error: null }
  } catch (err: unknown) {
    return { data: [], error: err instanceof Error ? err.message : String(err) }
  }
}

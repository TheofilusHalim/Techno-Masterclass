import { supabase } from './supabase'

export type PaymentChannelChoice = 'qris' | 'ewallet' | 'va' | 'all'

export interface XenditInvoiceSession {
  invoice_id: string
  external_id: string
  invoice_url: string
  status: string
  amount: number
  expiry_date?: string
}

export interface XenditInvoiceStatus {
  invoice_id: string
  external_id: string
  status: string
  is_paid: boolean
  is_expired: boolean
  amount: number
  paid_amount: number
  payment_method: string | null
  payment_channel: string | null
  paid_at: string | null
}

async function extractFunctionError(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error) {
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) {
        const json = await ctx.json()
        if (json?.error) return String(json.error)
      }
    } catch {
      // ignore json parse failure
    }
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

/**
 * Calls Supabase Edge Function `xendit-create-invoice` to generate a Xendit Test Mode
 * Hosted Invoice Checkout URL (QRIS / E-Wallet / Virtual Account).
 */
export async function createXenditInvoice(params: {
  amount: number
  description: string
  payerEmail?: string
  paymentMethod?: PaymentChannelChoice
  externalId?: string
}): Promise<{ data: XenditInvoiceSession | null; error: string | null }> {
  const { data, error } = await supabase.functions.invoke('xendit-create-invoice', {
    body: params,
  })

  if (error) {
    const msg = await extractFunctionError(error, 'Gagal membuat invoice pembayaran Xendit.')
    return { data: null, error: msg }
  }

  if (data?.error) {
    return { data: null, error: String(data.error) }
  }

  return { data: data as XenditInvoiceSession, error: null }
}

/**
 * Calls Supabase Edge Function `xendit-check-invoice` to verify directly with Xendit
 * whether the invoice has been PAID / SETTLED or EXPIRED.
 */
export async function checkXenditInvoiceStatus(
  invoiceId: string
): Promise<{ data: XenditInvoiceStatus | null; error: string | null }> {
  const { data, error } = await supabase.functions.invoke('xendit-check-invoice', {
    body: { invoiceId },
  })

  if (error) {
    const msg = await extractFunctionError(error, 'Gagal memeriksa status pembayaran Xendit.')
    return { data: null, error: msg }
  }

  if (data?.error) {
    return { data: null, error: String(data.error) }
  }

  return { data: data as XenditInvoiceStatus, error: null }
}

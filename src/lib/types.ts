export type Day = { open: boolean; from: string; to: string; break_from: string; break_to: string }
export type Theme = { primary: string; mode: 'dark' | 'light'; radius?: string }
export type BookingCfg = {
  step: number; notice_hours: number; ahead_days: number; cancel_hours: number
  require_confirm: boolean; show_prices: boolean; ask_note: boolean
}
export type Loyalty = { enabled: boolean; visits: number; reward_type: 'free' | 'percent' | 'fixed'; reward_value: number; label: string }
export type Messages = Record<'client_booked' | 'confirm' | 'reminder' | 'thanks' | 'comeback' | 'promo', string>

export type Shop = {
  id: string; owner_id?: string; slug: string; name: string; tagline: string; about: string
  logo_url: string | null; cover_url: string | null; whatsapp: string; instagram: string; address: string; maps_url: string
  theme: Theme; locale: string; currency: string; timezone: string; country_code: string
  hours: { days: Day[] }; booking: BookingCfg; loyalty: Loyalty; messages?: Messages; client_message?: string
  gallery?: string[]; plan?: string; active?: boolean
  status?: ShopStatus; shop_status?: ShopStatus; trial_ends_at?: string | null; paid_until?: string | null
  billing_cycle?: 'monthly' | 'yearly'; billing_provider?: string | null; billing_doc?: string | null; billing_email?: string | null; admin_note?: string
}
export type ShopStatus = 'teste' | 'ativa' | 'atrasada' | 'bloqueada' | 'suspensa'
export type Plan = { id: string; name: string; price_month: number; price_year: number; max_professionals: number | null; features: string[]; sort: number; active: boolean }
export type PlatformSettings = { id: number; trial_days: number; grace_days: number; sales_whatsapp: string; pix_key: string; sales_message: string }
export type Payment = { id: string; shop_id: string; provider: string; provider_payment_id: string | null; amount: number; months: number; note: string; paid_at: string }
export type Service = { id: string; shop_id?: string; name: string; description: string; duration_min: number; price: number; image_url: string | null; active?: boolean; sort: number }
export type Professional = {
  id: string; shop_id?: string; name: string; role: string; photo_url: string | null; whatsapp?: string
  service_ids: string[] | null; days_off: number[]; commission_pct?: number; active?: boolean; sort: number
}
export type Customer = {
  id: string; shop_id: string; name: string; phone: string; birthday: string | null; notes: string
  stamps: number; visits: number; total_spent: number; last_visit: string | null; created_at: string
}
export type Status = 'pendente' | 'confirmado' | 'concluido' | 'cancelado' | 'faltou'
export type Booking = {
  id: string; shop_id: string; code: string; customer_id: string | null; customer_name: string; customer_phone: string
  service_id: string | null; service_name: string; professional_id: string | null; professional_name: string
  date: string; start_min: number; duration_min: number; price: number; discount: number; total: number
  promo: string | null; loyalty_redeemed: boolean; payment: string; status: Status; note: string; origin: string; created_at: string
}
export type Promotion = {
  id: string; shop_id?: string; title: string; description: string; code: string | null; kind: 'percent' | 'fixed'; value: number
  weekdays: number[] | null; service_ids: string[] | null; from_min: number | null; to_min: number | null
  starts_on: string | null; ends_on: string | null; show_banner?: boolean; active?: boolean
}
export type Ad = {
  id: string; shop_id?: string; title: string; body: string; image_url: string | null; link_url: string | null
  cta: string; color: string; placement: 'top' | 'after_booking'; active?: boolean; sort: number
}
export type Block = { id: string; shop_id: string; professional_id: string | null; date: string; start_min: number | null; end_min: number | null; reason: string }
export type Busy = { bookings: { p: string; d: string; s: number; m: number }[]; blocks: { p: string | null; d: string; s: number | null; e: number | null }[] }
export type PublicData = { shop: Shop; services: Service[]; professionals: Professional[]; promotions: Promotion[]; ads: Ad[] }

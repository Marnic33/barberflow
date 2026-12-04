import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configured = Boolean(url && key)
export const supabase = createClient(url || 'https://example.supabase.co', key || 'public-anon-key', {
  auth: { persistSession: true, autoRefreshToken: true },
})

export function errText(e: unknown): string {
  if (!e) return 'Erro desconhecido'
  if (typeof e === 'string') return e
  const m = (e as { message?: string }).message || ''
  if (/duplicate key.*slug/i.test(m)) return 'Esse link já está em uso. Escolha outro.'
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos.'
  if (/Failed to fetch/i.test(m)) return 'Sem conexão com o servidor.'
  return m || 'Erro inesperado'
}

export async function uploadImage(shopId: string, file: File, name: string): Promise<string> {
  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${shopId}/${name}-${Date.now()}.${ext}`
  const blob = await shrink(file)
  const { error } = await supabase.storage.from('media').upload(path, blob, { upsert: false, contentType: blob.type })
  if (error) throw error
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
}

async function shrink(file: File, max = 1400): Promise<Blob> {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return file
  const bmp = await createImageBitmap(file).catch(() => null)
  if (!bmp || (bmp.width <= max && file.size < 600_000)) return file
  const s = Math.min(1, max / bmp.width)
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return await new Promise<Blob>((r) => c.toBlob((b) => r(b || file), file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82))
}

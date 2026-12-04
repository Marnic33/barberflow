import { useEffect, useRef, useState, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, type ButtonHTMLAttributes } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'soft' | 'danger'; size?: 'sm' | 'md' | 'lg'; loading?: boolean }
export function Button({ variant = 'primary', size = 'md', loading, className = '', children, disabled, ...p }: BtnProps) {
  const v = {
    primary: 'bg-brand text-white hover:brightness-110',
    ghost: 'border border-white/15 text-zinc-100 hover:bg-white/5',
    soft: 'bg-white/10 text-zinc-100 hover:bg-white/15',
    danger: 'bg-red-500/15 text-red-300 hover:bg-red-500/25',
  }[variant]
  const s = { sm: 'h-9 px-3 text-sm rounded-lg', md: 'h-11 px-4 text-[15px] rounded-xl', lg: 'h-14 px-6 text-base rounded-2xl' }[size]
  return (
    <button {...p} disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-bold transition disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${v} ${s} ${className}`}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}{children}
    </button>
  )
}

const field = 'w-full rounded-xl border border-white/10 bg-white/5 px-3.5 h-11 text-[16px] text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-brand focus:ring-2 focus:ring-brand/30'
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${field} ${p.className || ''}`} />
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${field} ${p.className || ''}`} />
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={`${field} h-auto min-h-[96px] py-3 ${p.className || ''}`} />

export function Field({ label, hint, children, className = '' }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-semibold text-zinc-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label?: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-center gap-3 text-left min-h-[44px]">
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-brand' : 'bg-white/15'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      {label && <span><span className="block text-sm font-semibold text-zinc-100">{label}</span>{hint && <span className="block text-xs text-zinc-500">{hint}</span>}</span>}
    </button>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-zinc-900/70 p-4 sm:p-6 ${className}`}>{children}</div>
}

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="font-display text-3xl sm:text-4xl tracking-wide text-white">{title}</h1>{sub && <p className="mt-1 text-zinc-400">{sub}</p>}</div>
      {action}
    </div>
  )
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-6" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-white/10 bg-zinc-900 p-5 sm:p-7" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold text-white">{title}</h2>
          <button onClick={onClose} aria-label="Fechar" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><X className="h-5 w-5" /></button></div>
        {children}
      </div>
    </div>
  )
}

let pushToast: (m: string, kind?: 'ok' | 'err') => void = () => {}
export const toast = (m: string, kind: 'ok' | 'err' = 'ok') => pushToast(m, kind)
export function Toaster() {
  const [t, setT] = useState<{ m: string; k: string; id: number } | null>(null)
  const timer = useRef<number>()
  pushToast = (m, k = 'ok') => { setT({ m, k, id: Date.now() }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setT(null), 3200) }
  if (!t) return null
  return (
    <div role="status" className={`fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-xl px-4 py-3 font-semibold shadow-2xl max-w-[92vw] ${t.k === 'err' ? 'bg-red-600 text-white' : 'bg-white text-zinc-900'}`}>{t.m}</div>
  )
}

export function ImageInput({ value, onPick, onClear, label, round, busy }: { value?: string | null; onPick: (f: File) => void; onClear?: () => void; label: string; round?: boolean; busy?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={() => ref.current?.click()}
        className={`relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden border border-dashed border-white/20 bg-white/5 hover:border-brand ${round ? 'rounded-full' : 'rounded-2xl'}`}>
        {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6 text-zinc-500" />}
      </button>
      <div className="text-sm">
        <div className="font-semibold text-zinc-200">{label}</div>
        <div className="mt-1 flex gap-2">
          <button type="button" className="text-brand font-semibold" onClick={() => ref.current?.click()}>{value ? 'Trocar' : 'Enviar imagem'}</button>
          {value && onClear && <button type="button" className="text-zinc-400" onClick={onClear}>Remover</button>}
        </div>
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = '' }} />
    </div>
  )
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center">
      {icon && <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-white/5 text-zinc-400">{icon}</div>}
      <div className="font-bold text-zinc-100">{title}</div>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function useConfirm() {
  const [armed, setArmed] = useState<string | null>(null)
  const t = useRef<number>()
  return (key: string, fn: () => void) => {
    if (armed === key) { setArmed(null); fn(); return }
    setArmed(key); clearTimeout(t.current); t.current = window.setTimeout(() => setArmed(null), 3000)
    toast('Toque de novo para confirmar')
  }
}

export function Pole({ className = '' }: { className?: string }) {
  const stripes = Array.from({ length: 12 }, (_, i) => (
    <g key={i}>
      <polygon points={`0,${i * 80} 220,${i * 80 - 70} 220,${i * 80 - 40} 0,${i * 80 + 30}`} fill="rgb(var(--brand))" />
      <polygon points={`0,${i * 80 + 40} 220,${i * 80 - 30} 220,${i * 80} 0,${i * 80 + 70}`} fill="#2c5aa0" />
    </g>
  ))
  return (
    <svg viewBox="0 0 220 440" className={className} aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="pc" x1="0" x2="1"><stop offset="0" stopColor="#6d6d73" /><stop offset=".35" stopColor="#f2f2f4" /><stop offset=".6" stopColor="#9a9aa1" /><stop offset="1" stopColor="#4a4a50" /></linearGradient>
        <linearGradient id="pg" x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity=".35" /><stop offset=".3" stopColor="#fff" stopOpacity=".35" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".45" /></linearGradient>
        <radialGradient id="pw"><stop offset="0" stopColor="rgb(var(--brand))" stopOpacity=".45" /><stop offset="1" stopColor="rgb(var(--brand))" stopOpacity="0" /></radialGradient>
        <clipPath id="pt"><rect x="72" y="92" width="76" height="262" rx="6" /></clipPath>
      </defs>
      <circle cx="110" cy="220" r="150" fill="url(#pw)" />
      <ellipse cx="110" cy="432" rx="70" ry="8" fill="#000" opacity=".5" />
      <rect x="62" y="354" width="96" height="30" rx="6" fill="url(#pc)" /><rect x="80" y="384" width="60" height="48" rx="4" fill="url(#pc)" />
      <rect x="72" y="92" width="76" height="262" fill="#f4f1ec" />
      <g clipPath="url(#pt)"><g className="pole-stripes">{stripes}</g></g>
      <rect x="72" y="92" width="76" height="262" fill="url(#pg)" />
      <rect x="62" y="66" width="96" height="28" rx="6" fill="url(#pc)" />
      <path d="M70 66 Q110 6 150 66Z" fill="url(#pc)" /><circle cx="110" cy="26" r="9" fill="url(#pc)" />
    </svg>
  )
}

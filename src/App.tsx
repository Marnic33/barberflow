import { Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from './components/ui'
import { configured } from './lib/supabase'
import Landing from './pages/Landing'
import PublicShop from './pages/PublicShop'
import Admin from './pages/admin/Admin'
import Super from './pages/super/Super'

export default function App() {
  if (!configured) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div><h1 className="font-display text-4xl text-white">BarberFlow</h1>
          <p className="mt-2 text-zinc-400">Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente.</p></div>
      </div>
    )
  }
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/b/:slug" element={<PublicShop />} />
        <Route path="/admin/*" element={<Admin />} />
        <Route path="/super" element={<Super />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  )
}

import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import Layout from '@/components/Layout'

const Dashboard = lazy(() => import('@/pages/Dashboard'))
const Inventory = lazy(() => import('@/pages/Inventory'))
const Materials = lazy(() => import('@/pages/Materials'))
const Purchases = lazy(() => import('@/pages/Purchases'))
const Sales = lazy(() => import('@/pages/Sales'))
const Ledger = lazy(() => import('@/pages/Ledger'))

export default function App() {
  return (
    <Suspense fallback={<div className="grid min-h-[50dvh] place-items-center text-slate-500">正在加载页面…</div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/materials" element={<Materials />} />
          <Route path="/purchases" element={<Purchases />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/ledger" element={<Ledger />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <Toaster position="top-center" richColors closeButton />
    </Suspense>
  )
}

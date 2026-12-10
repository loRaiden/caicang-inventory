import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDownToLine, ArrowUpFromLine, Boxes, CircleDollarSign, PackageOpen, TriangleAlert } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '@/api'
import { dateTime, money, quantity } from '@/format'
import type { DashboardData } from '@/types'
import PageHeader from '@/components/PageHeader'

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    try {
      setData(await api<DashboardData>('/api/dashboard'))
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '加载失败')
    }
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 首次挂载读取服务端数据
  useEffect(() => { void load() }, [load])

  return (
    <div>
      <PageHeader
        title="仓库工作台"
        description="查看当前库存价值、今日销售和需要补货的材料。"
        action={<Link to="/purchases" className="button-primary"><ArrowDownToLine className="size-4" />采购入库</Link>}
      />
      {error && <div className="error-banner">{error}<button onClick={() => void load()}>重新加载</button></div>}
      {!data && !error ? <div className="py-24 text-center text-slate-500">正在读取仓库数据…</div> : data && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="库存概况">
            <div className="stat-card"><div className="stat-label"><Boxes className="size-4" />材料种类</div><div className="stat-value">{data.materialCount}<span className="stat-unit">种</span></div><div className="stat-note">不同规格分别管理</div></div>
            <div className="stat-card"><div className="stat-label"><CircleDollarSign className="size-4" />库存成本价值</div><div className="stat-value">{money(data.stockValue)}</div><div className="stat-note">按移动平均成本计算</div></div>
            <div className="stat-card"><div className="stat-label"><ArrowUpFromLine className="size-4" />今日销售额</div><div className="stat-value">{money(data.todaySales)}</div><div className="stat-note">{data.todayOrders} 张销售单 · 毛利 {money(data.todayProfit)}</div></div>
            <div className="stat-card"><div className="stat-label"><TriangleAlert className="size-4" />低库存预警</div><div className={`stat-value ${data.lowStockCount > 0 ? 'text-amber-700' : ''}`}>{data.lowStockCount}<span className="stat-unit">项</span></div><div className="stat-note">达到预警值需要补货</div></div>
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
            <section className="panel p-5 md:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div><h2 className="section-title">近 7 日销售</h2><p className="section-subtitle">按销售出库单实际成交金额统计</p></div>
                <Link to="/sales" className="text-sm font-medium text-brand hover:underline">查看销售单</Link>
              </div>
              <div className="h-64" role="img" aria-label="近七日销售金额柱状图">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.salesByDay} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <Tooltip formatter={(value) => money(Number(value))} cursor={{ fill: '#f1f5f9' }} />
                    <Bar dataKey="amount" name="销售额" fill="#0f766e" radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel p-5 md:p-6">
              <div className="mb-5"><h2 className="section-title">补货提醒</h2><p className="section-subtitle">库存小于或等于预警值</p></div>
              {data.lowStock.length === 0 ? (
                <div className="grid h-56 place-items-center text-center"><div><PackageOpen className="mx-auto mb-3 size-8 text-emerald-600" /><p className="font-medium text-slate-700">当前没有低库存材料</p><p className="mt-1 text-sm text-slate-500">库存状态良好</p></div></div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.lowStock.map(item => <Link to="/inventory" key={item.id} className="flex min-h-16 items-center justify-between gap-3 py-3 hover:bg-slate-50">
                    <div><div className="font-medium text-slate-800">{item.name}</div><div className="mt-0.5 text-xs text-slate-500">{item.spec}</div></div>
                    <div className="text-right"><div className="font-bold text-amber-700">{quantity(item.stock)} {item.baseUnit}</div><div className="mt-0.5 text-xs text-slate-500">预警 {quantity(item.lowStock)}</div></div>
                  </Link>)}
                </div>
              )}
            </section>
          </div>

          <section className="panel mt-6 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 md:px-6"><div><h2 className="section-title">最新出入库</h2><p className="section-subtitle">每笔业务均保留库存流水</p></div><Link to="/ledger" className="text-sm font-medium text-brand hover:underline">全部流水</Link></div>
            <div className="divide-y divide-slate-100">
              {data.recent.map(item => <div key={item.docNo} className="flex min-h-16 items-center gap-3 px-5 py-3 md:px-6">
                <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${item.type === 'PURCHASE' ? 'bg-emerald-50 text-emerald-700' : 'bg-orange-50 text-orange-700'}`}>
                  {item.type === 'PURCHASE' ? <ArrowDownToLine className="size-4" /> : <ArrowUpFromLine className="size-4" />}
                </span>
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium text-slate-800">{item.materialName}<span className={`ml-2 ${item.type === 'PURCHASE' ? 'text-emerald-700' : 'text-orange-700'}`}>{item.quantityDelta > 0 ? '+' : ''}{quantity(item.quantityDelta)} {item.baseUnit}</span></div><div className="mt-0.5 text-xs text-slate-500">{item.docNo} · {dateTime(item.createdAt)}</div></div>
                <div className="hidden text-sm font-semibold text-slate-700 sm:block">{money(item.amount)}</div>
              </div>)}
            </div>
          </section>
        </>
      )}
    </div>
  )
}

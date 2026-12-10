import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowDownToLine, PackageSearch, Search, TriangleAlert } from 'lucide-react'
import { api } from '@/api'
import { money, quantity, unitPrice } from '@/format'
import type { Material } from '@/types'
import PageHeader from '@/components/PageHeader'
import EditDeleteActions from '@/components/EditDeleteActions'

export default function Inventory() {
  const navigate = useNavigate()
  const [items, setItems] = useState<Material[]>([])
  const [search, setSearch] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true)
    try { setItems(await api<Material[]>('/api/materials')); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : '读取库存失败') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  const filtered = useMemo(() => items.filter(item => {
    const matches = `${item.sku}${item.name}${item.category}${item.spec}`.toLowerCase().includes(search.toLowerCase())
    return matches && (!lowOnly || item.stock <= item.lowStock)
  }), [items, search, lowOnly])
  const totalValue = filtered.reduce((sum, item) => sum + item.stockValue, 0)

  return (
    <div>
      <PageHeader title="库存查询" description="库存统一按米、根、盒等基础单位记录，成本采用移动加权平均。" action={<Link to="/purchases" className="button-primary"><ArrowDownToLine className="size-4" />补充库存</Link>} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <label className="relative max-w-md flex-1"><span className="sr-only">搜索库存</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input className="field-input pl-9" value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索材料或规格" /></label>
          <button className={`button-secondary ${lowOnly ? 'border-amber-400 bg-amber-50 text-amber-800' : ''}`} onClick={() => setLowOnly(value => !value)}><TriangleAlert className="size-4" />{lowOnly ? '显示全部' : '只看低库存'}</button>
        </div>
        <div className="text-sm text-slate-500">当前结果库存价值 <span className="ml-1 font-bold text-ink">{money(totalValue)}</span></div>
      </div>
      <section className="panel overflow-hidden">
        {error && <div className="error-banner">{error}<button onClick={() => void load()}>重试</button></div>}
        {loading ? <div className="py-20 text-center text-slate-500">正在计算库存…</div> : filtered.length === 0 ? <div className="empty-state"><PackageSearch className="size-9 text-slate-400" /><h2>没有匹配的库存</h2><p>清空搜索或关闭低库存筛选后再试。</p></div> : (
          <>
            <div className="hidden overflow-x-auto md:block"><table className="data-table"><thead><tr><th>材料</th><th>规格</th><th className="text-right">当前库存</th><th className="text-right">平均成本</th><th className="text-right">库存价值</th><th>状态</th><th className="text-right">操作</th></tr></thead><tbody>
              {filtered.map(item => <tr key={item.id}><td><div className="font-semibold text-slate-800">{item.name}</div><div className="mt-1 font-mono text-xs text-slate-500">{item.sku}</div></td><td>{item.spec}</td><td className="text-right"><span className="font-bold text-ink">{quantity(item.stock)}</span> {item.baseUnit}</td><td className="text-right">{unitPrice(item.averageCost)} 元</td><td className="text-right font-medium">{money(item.stockValue)}</td><td>{item.stock <= item.lowStock ? <span className="status-warning">需要补货</span> : <span className="status-normal">库存正常</span>}</td><td><EditDeleteActions label={item.name} onEdit={() => navigate(`/materials?edit=${item.id}`)} onDelete={() => navigate(`/materials?delete=${item.id}`)} /></td></tr>)}
            </tbody></table></div>
            <div className="divide-y divide-slate-100 md:hidden">{filtered.map(item => <article key={item.id} className="p-4"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-800">{item.name}</h2><p className="mt-1 text-xs text-slate-500">{item.spec}</p></div><div className="flex items-center gap-2">{item.stock <= item.lowStock ? <span className="status-warning">需要补货</span> : <span className="status-normal">正常</span>}<EditDeleteActions compact label={item.name} onEdit={() => navigate(`/materials?edit=${item.id}`)} onDelete={() => navigate(`/materials?delete=${item.id}`)} /></div></div><div className="mt-4 grid grid-cols-3 gap-2 text-sm"><div><div className="text-xs text-slate-500">库存</div><div className="mt-1 font-bold">{quantity(item.stock)} {item.baseUnit}</div></div><div><div className="text-xs text-slate-500">平均成本</div><div className="mt-1 font-medium">{unitPrice(item.averageCost)}</div></div><div><div className="text-xs text-slate-500">库存价值</div><div className="mt-1 font-medium">{money(item.stockValue)}</div></div></div></article>)}</div>
          </>
        )}
      </section>
    </div>
  )
}

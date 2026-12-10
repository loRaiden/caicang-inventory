import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowUpFromLine, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { api, jsonOptions } from '@/api'
import { dateTime, money, quantity, unitPrice } from '@/format'
import type { Material, Sale } from '@/types'
import PageHeader from '@/components/PageHeader'
import SaleForm, { type SaleInput } from '@/components/SaleForm'
import ConfirmDialog from '@/components/ConfirmDialog'
import EditDeleteActions from '@/components/EditDeleteActions'

export default function Sales() {
  const [items, setItems] = useState<Sale[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Sale | null>(null)
  const [deleting, setDeleting] = useState<Sale | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [saleData, materialData] = await Promise.all([api<Sale[]>('/api/sales'), api<Material[]>('/api/materials')])
      setItems(saleData); setMaterials(materialData); setError('')
    } catch (reason) { setError(reason instanceof Error ? reason.message : '读取销售单失败') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (loading) return
    const editId = searchParams.get('edit')
    if (!editId) return
    const item = items.find(candidate => candidate.id === editId)
    if (item) {
      setEditing(item)
      setOpen(true)
    }
    setSearchParams({}, { replace: true })
  }, [items, loading, searchParams, setSearchParams])

  function openNew() {
    setEditing(null)
    setOpen(true)
  }

  function openEdit(item: Sale) {
    setEditing(item)
    setOpen(true)
  }

  async function save(input: SaleInput) {
    if (editing) {
      const result = await api<Sale>(`/api/sales/${editing.id}`, jsonOptions('PUT', input))
      toast.success(`销售单已修改：${result.docNo}，库存与毛利已重算`)
    } else {
      const result = await api<Sale>('/api/sales', jsonOptions('POST', input))
      toast.success(`出库成功：${result.docNo}`)
    }
    await load()
  }

  async function remove() {
    if (!deleting) return
    await api(`/api/sales/${deleting.id}`, { method: 'DELETE' })
    toast.success(`销售单 ${deleting.docNo} 已删除，库存与毛利已重算`)
    await load()
  }

  const total = items.reduce((sum, item) => sum + item.totalPrice, 0)
  const profit = items.reduce((sum, item) => sum + item.profit, 0)

  return (
    <div>
      <PageHeader title="销售出库" description="按基础单位销售，保存实际成交价、成本快照和每笔毛利。" action={<button className="button-primary" onClick={openNew} disabled={materials.length === 0}><Plus className="size-4" />新建销售单</button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500"><span>最近 {items.length} 张销售单</span><span>销售额 <strong className="text-ink">{money(total)}</strong><span className="mx-2">·</span>毛利 <strong className="text-emerald-700">{money(profit)}</strong></span></div>
      <section className="panel overflow-hidden">
        {error && <div className="error-banner">{error}<button onClick={() => void load()}>重试</button></div>}
        {loading ? <div className="py-20 text-center text-slate-500">正在读取销售单…</div> : items.length === 0 ? <div className="empty-state"><ArrowUpFromLine className="size-9 text-slate-400" /><h2>还没有销售出库记录</h2><p>销售后会自动扣减库存，并记录当时的成本。</p>{materials.length > 0 && <button className="button-primary" onClick={openNew}><Plus className="size-4" />新建销售单</button>}</div> : (
          <>
            <div className="hidden overflow-x-auto lg:block"><table className="data-table"><thead><tr><th>销售单号／日期</th><th>材料</th><th>客户</th><th className="text-right">数量</th><th className="text-right">成交单价</th><th className="text-right">销售金额</th><th className="text-right">毛利</th><th className="text-right">操作</th></tr></thead><tbody>
              {items.map(item => <tr key={item.id}><td><div className="font-mono text-xs font-semibold text-slate-700">{item.docNo}</div><div className="mt-1 text-xs text-slate-500">{dateTime(item.createdAt)}</div></td><td><div className="font-semibold text-slate-800">{item.materialName}</div><div className="mt-1 text-xs text-slate-500">{item.spec}</div></td><td>{item.customer || '—'}</td><td className="text-right text-orange-700">−{quantity(item.quantity)} {item.baseUnit}</td><td className="text-right">{unitPrice(item.unitPrice)} 元</td><td className="text-right font-semibold">{money(item.totalPrice)}</td><td className={`text-right font-medium ${item.profit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(item.profit)}</td><td><EditDeleteActions label={item.docNo} onEdit={() => openEdit(item)} onDelete={() => setDeleting(item)} /></td></tr>)}
            </tbody></table></div>
            <div className="divide-y divide-slate-100 lg:hidden">{items.map(item => <article key={item.id} className="p-4"><div className="flex items-start justify-between gap-3"><div><div className="font-mono text-xs text-slate-500">{item.docNo}</div><h2 className="mt-1 font-semibold text-slate-800">{item.materialName}</h2><p className="mt-1 text-xs text-slate-500">{item.spec}</p></div><EditDeleteActions compact label={item.docNo} onEdit={() => openEdit(item)} onDelete={() => setDeleting(item)} /></div><div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><div className="text-xs text-slate-500">销售数量</div><div className="mt-1 text-orange-700">−{quantity(item.quantity)} {item.baseUnit}</div></div><div><div className="text-xs text-slate-500">销售金额</div><div className="mt-1 font-semibold">{money(item.totalPrice)}</div></div><div><div className="text-xs text-slate-500">毛利</div><div className={`mt-1 font-medium ${item.profit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(item.profit)}</div></div></div><div className="mt-3 text-xs text-slate-500">{item.customer || '未填写客户'} · {unitPrice(item.unitPrice)} 元／{item.baseUnit} · {dateTime(item.createdAt)}</div></article>)}</div>
          </>
        )}
      </section>
      <SaleForm open={open} onOpenChange={setOpen} materials={materials} sale={editing} onSave={save} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={value => { if (!value) setDeleting(null) }} title={`删除销售单 ${deleting?.docNo || ''}？`} description="删除后将恢复对应销售数量，并重算后续库存、销售成本和毛利。此操作不可恢复。" onConfirm={remove} />
    </div>
  )
}

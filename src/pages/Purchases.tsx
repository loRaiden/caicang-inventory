import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowDownToLine, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { api, jsonOptions } from '@/api'
import { dateTime, money, quantity, unitPrice } from '@/format'
import type { Material, Purchase } from '@/types'
import PageHeader from '@/components/PageHeader'
import PurchaseForm, { type PurchaseInput } from '@/components/PurchaseForm'
import ConfirmDialog from '@/components/ConfirmDialog'
import EditDeleteActions from '@/components/EditDeleteActions'

export default function Purchases() {
  const [items, setItems] = useState<Purchase[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Purchase | null>(null)
  const [deleting, setDeleting] = useState<Purchase | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [purchaseData, materialData] = await Promise.all([api<Purchase[]>('/api/purchases'), api<Material[]>('/api/materials')])
      setItems(purchaseData); setMaterials(materialData); setError('')
    } catch (reason) { setError(reason instanceof Error ? reason.message : '读取入库单失败') }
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

  function openEdit(item: Purchase) {
    setEditing(item)
    setOpen(true)
  }

  async function save(input: PurchaseInput) {
    if (editing) {
      const result = await api<Purchase>(`/api/purchases/${editing.id}`, jsonOptions('PUT', input))
      toast.success(`入库单已修改：${result.docNo}，库存与成本已重算`)
    } else {
      const result = await api<Purchase>('/api/purchases', jsonOptions('POST', input))
      toast.success(`入库成功：${result.docNo}`)
    }
    await load()
  }

  async function remove() {
    if (!deleting) return
    await api(`/api/purchases/${deleting.id}`, { method: 'DELETE' })
    toast.success(`入库单 ${deleting.docNo} 已删除，库存与成本已重算`)
    await load()
  }

  const total = items.reduce((sum, item) => sum + item.totalPrice, 0)

  return (
    <div>
      <PageHeader title="采购入库" description="按件录入采购数量和总价，自动换算基础单位数量与成本。" action={<button className="button-primary" onClick={openNew} disabled={materials.length === 0}><Plus className="size-4" />新建入库单</button>} />
      <div className="mb-4 flex items-center justify-between text-sm text-slate-500"><span>最近 {items.length} 张入库单</span><span>页面合计 <strong className="ml-1 text-ink">{money(total)}</strong></span></div>
      <section className="panel overflow-hidden">
        {error && <div className="error-banner">{error}<button onClick={() => void load()}>重试</button></div>}
        {loading ? <div className="py-20 text-center text-slate-500">正在读取入库单…</div> : items.length === 0 ? <div className="empty-state"><ArrowDownToLine className="size-9 text-slate-400" /><h2>还没有采购入库记录</h2><p>{materials.length === 0 ? '请先在材料资料中创建材料。' : '创建第一张采购入库单，库存会自动增加。'}</p>{materials.length > 0 && <button className="button-primary" onClick={openNew}><Plus className="size-4" />新建入库单</button>}</div> : (
          <>
            <div className="hidden overflow-x-auto lg:block"><table className="data-table"><thead><tr><th>入库单号／日期</th><th>材料</th><th>供应商</th><th className="text-right">采购数量</th><th className="text-right">基础单位成本</th><th className="text-right">进货总额</th><th className="text-right">操作</th></tr></thead><tbody>
              {items.map(item => <tr key={item.id}><td><div className="font-mono text-xs font-semibold text-slate-700">{item.docNo}</div><div className="mt-1 text-xs text-slate-500">{dateTime(item.createdAt)}</div></td><td><div className="font-semibold text-slate-800">{item.materialName}</div><div className="mt-1 text-xs text-slate-500">{item.spec}</div></td><td>{item.supplier || '—'}</td><td className="text-right"><div>{quantity(item.packageQuantity)} {item.packageUnit}</div><div className="mt-1 text-xs text-emerald-700">＋{quantity(item.baseQuantity)} {item.baseUnit}</div></td><td className="text-right">{unitPrice(item.unitCost)} 元</td><td className="text-right font-semibold">{money(item.totalPrice)}</td><td><EditDeleteActions label={item.docNo} onEdit={() => openEdit(item)} onDelete={() => setDeleting(item)} /></td></tr>)}
            </tbody></table></div>
            <div className="divide-y divide-slate-100 lg:hidden">{items.map(item => <article key={item.id} className="p-4"><div className="flex items-start justify-between gap-3"><div><div className="font-mono text-xs text-slate-500">{item.docNo}</div><h2 className="mt-1 font-semibold text-slate-800">{item.materialName}</h2><p className="mt-1 text-xs text-slate-500">{item.spec}</p></div><EditDeleteActions compact label={item.docNo} onEdit={() => openEdit(item)} onDelete={() => setDeleting(item)} /></div><div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><div className="text-xs text-slate-500">采购</div><div className="mt-1">{quantity(item.packageQuantity)} {item.packageUnit}</div></div><div><div className="text-xs text-slate-500">入库</div><div className="mt-1 text-emerald-700">＋{quantity(item.baseQuantity)} {item.baseUnit}</div></div><div><div className="text-xs text-slate-500">进货总额</div><div className="mt-1 font-semibold">{money(item.totalPrice)}</div></div></div><div className="mt-3 text-xs text-slate-500">{item.supplier || '未填写供应商'} · {unitPrice(item.unitCost)} 元／{item.baseUnit} · {dateTime(item.createdAt)}</div></article>)}</div>
          </>
        )}
      </section>
      <PurchaseForm open={open} onOpenChange={setOpen} materials={materials} purchase={editing} onSave={save} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={value => { if (!value) setDeleting(null) }} title={`删除入库单 ${deleting?.docNo || ''}？`} description="删除后将扣减对应入库数量，并重算后续库存、销售成本和毛利。若会导致后续销售库存不足，删除会被拒绝。此操作不可恢复。" onConfirm={remove} />
    </div>
  )
}

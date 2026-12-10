import { useEffect, useState } from 'react'
import { Loader2, TriangleAlert } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { money, quantity, unitPrice } from '@/format'
import type { Material, Sale } from '@/types'

export type SaleInput = {
  materialId: string
  quantity: number
  unitPrice: number
  customer: string
  note: string
  clientToken: string
}

export default function SaleForm({ open, onOpenChange, materials, sale, onSave }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  materials: Material[]
  sale?: Sale | null
  onSave: (input: SaleInput) => Promise<void>
}) {
  const [materialId, setMaterialId] = useState('')
  const [saleQuantity, setSaleQuantity] = useState(1)
  const [salePrice, setSalePrice] = useState(0)
  const [customer, setCustomer] = useState('')
  const [note, setNote] = useState('')
  const [token, setToken] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const material = materials.find(item => item.id === materialId)

  useEffect(() => {
    if (open) {
      const first = materials[0]
      setMaterialId(sale?.materialId || first?.id || '')
      setSalePrice(sale?.unitPrice ?? first?.retailPrice ?? 0)
      setSaleQuantity(sale?.quantity || 1)
      setCustomer(sale?.customer || '')
      setNote(sale?.note || '')
      setToken(crypto.randomUUID())
      setError('')
    }
  }, [open, materials, sale])

  function changeMaterial(id: string) {
    setMaterialId(id)
    const next = materials.find(item => item.id === id)
    setSalePrice(next?.retailPrice || 0)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave({ materialId, quantity: saleQuantity, unitPrice: salePrice, customer, note, clientToken: token })
      onOpenChange(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '保存销售单失败')
    } finally {
      setSaving(false)
    }
  }

  const insufficient = !sale && material ? saleQuantity > material.stock : false
  const amount = saleQuantity * salePrice
  const estimatedCost = sale?.costPrice ?? material?.averageCost ?? 0
  const estimatedProfit = saleQuantity * (salePrice - estimatedCost)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{sale ? `修改销售单 ${sale.docNo}` : '新建销售出库单'}</DialogTitle>
          <DialogDescription>{sale ? '保存后将重新核算该材料的库存、后续销售成本和毛利。' : '成交价可以调整，系统会保存本次成本快照并计算毛利。'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <label className="field-label">销售材料
            <select className="field-input disabled:cursor-not-allowed disabled:bg-slate-100" value={materialId} onChange={e => changeMaterial(e.target.value)} disabled={Boolean(sale)} required>
              {materials.map(item => <option key={item.id} value={item.id}>{item.name}｜{item.spec}｜库存 {quantity(item.stock)} {item.baseUnit}</option>)}
            </select>
            {sale && <span className="text-xs font-normal text-slate-500">修改单据时不可更换材料。</span>}
          </label>
          {material && (
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-brand-soft p-4 text-sm">
              <div><span className="text-slate-500">当前库存</span><div className="mt-1 font-semibold text-ink">{quantity(material.stock)} {material.baseUnit}</div></div>
              <div><span className="text-slate-500">{sale ? '本单原成本' : '移动平均成本'}</span><div className="mt-1 font-semibold text-ink">{unitPrice(estimatedCost)} 元／{material.baseUnit}</div></div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">销售数量（{material?.baseUnit || '单位'}）
              <input className="field-input" type="number" min="0.001" step="0.001" value={saleQuantity} onChange={e => setSaleQuantity(Number(e.target.value))} required />
            </label>
            <label className="field-label">实际零售单价（元／{material?.baseUnit || '单位'}）
              <input className="field-input" type="number" min="0.000001" step="0.000001" value={salePrice} onChange={e => setSalePrice(Number(e.target.value))} required />
            </label>
          </div>
          {insufficient && <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800"><TriangleAlert className="size-4 shrink-0" />销售数量超过当前库存，提交时将被拦截。</div>}
          {sale && <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800"><TriangleAlert className="size-4 shrink-0" />若修改会导致任一历史时点库存不足，系统会拒绝保存并恢复原数据。</div>}
          <label className="field-label">客户（选填）
            <input className="field-input" value={customer} onChange={e => setCustomer(e.target.value)} placeholder="客户名称或现场零售" maxLength={200} />
          </label>
          <label className="field-label">备注（选填）
            <textarea className="field-input min-h-20 resize-none" value={note} onChange={e => setNote(e.target.value)} placeholder="销售说明" maxLength={500} />
          </label>
          <div className="flex items-end justify-between border-y border-slate-200 py-4">
            <div><div className="text-xs text-slate-500">预计毛利</div><div className={`mt-1 font-semibold ${estimatedProfit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(estimatedProfit)}</div></div>
            <div className="text-right"><div className="text-xs text-slate-500">销售金额</div><div className="mt-1 text-xl font-bold text-ink">{money(amount)}</div></div>
          </div>
          {error && <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          <DialogFooter>
            <button type="button" className="button-secondary" onClick={() => onOpenChange(false)}>取消</button>
            <button type="submit" className="button-primary" disabled={saving || !material || insufficient}>
              {saving && <Loader2 className="size-4 animate-spin" />}{sale ? '保存修改' : '确认出库'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

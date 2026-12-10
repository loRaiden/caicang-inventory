import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { money, quantity, unitPrice } from '@/format'
import type { Material, Purchase } from '@/types'

export type PurchaseInput = {
  materialId: string
  packageQuantity: number
  totalPrice: number
  supplier: string
  note: string
  clientToken: string
}

export default function PurchaseForm({ open, onOpenChange, materials, purchase, onSave }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  materials: Material[]
  purchase?: Purchase | null
  onSave: (input: PurchaseInput) => Promise<void>
}) {
  const [materialId, setMaterialId] = useState('')
  const [packageQuantity, setPackageQuantity] = useState(1)
  const [totalPrice, setTotalPrice] = useState(0)
  const [supplier, setSupplier] = useState('')
  const [note, setNote] = useState('')
  const [token, setToken] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const material = materials.find(item => item.id === materialId)
  const unitsPerPackage = purchase ? purchase.baseQuantity / purchase.packageQuantity : material?.unitsPerPackage || 1

  useEffect(() => {
    if (open) {
      setMaterialId(purchase?.materialId || materials[0]?.id || '')
      setPackageQuantity(purchase?.packageQuantity || 1)
      setTotalPrice(purchase?.totalPrice || 0)
      setSupplier(purchase?.supplier || '')
      setNote(purchase?.note || '')
      setToken(crypto.randomUUID())
      setError('')
    }
  }, [open, materials, purchase])

  const calculation = useMemo(() => {
    const baseQuantity = packageQuantity * unitsPerPackage
    return { baseQuantity, unitCost: baseQuantity > 0 ? totalPrice / baseQuantity : 0 }
  }, [unitsPerPackage, packageQuantity, totalPrice])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave({ materialId, packageQuantity, totalPrice, supplier, note, clientToken: token })
      onOpenChange(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '保存入库单失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{purchase ? `修改入库单 ${purchase.docNo}` : '新建采购入库单'}</DialogTitle>
          <DialogDescription>{purchase ? '保存后将重新核算该材料的库存、后续销售成本和毛利。' : '录入件数和进货总额，系统自动换算基础数量与成本。'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <label className="field-label">入库材料
            <select className="field-input disabled:cursor-not-allowed disabled:bg-slate-100" value={materialId} onChange={e => setMaterialId(e.target.value)} disabled={Boolean(purchase)} required>
              {materials.map(item => <option key={item.id} value={item.id}>{item.name}｜{item.spec}｜{item.sku}</option>)}
            </select>
            {purchase && <span className="text-xs font-normal text-slate-500">修改单据时不可更换材料。</span>}
          </label>
          {material && (
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-brand-soft p-4 text-sm">
              <div><span className="text-slate-500">{purchase ? '原单换算关系' : '换算关系'}</span><div className="mt-1 font-semibold text-ink">1 {material.packageUnit}＝{quantity(unitsPerPackage)} {material.baseUnit}</div></div>
              <div><span className="text-slate-500">当前库存</span><div className="mt-1 font-semibold text-ink">{quantity(material.stock)} {material.baseUnit}</div></div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">进货数量（{material?.packageUnit || '件'}）
              <input className="field-input" type="number" min="0.001" step="0.001" value={packageQuantity} onChange={e => setPackageQuantity(Number(e.target.value))} required />
            </label>
            <label className="field-label">进货总额（元）
              <input className="field-input" type="number" min="0" step="0.01" value={totalPrice} onChange={e => setTotalPrice(Number(e.target.value))} required />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4 border-y border-slate-200 py-4">
            <div><div className="text-xs text-slate-500">{purchase ? '修改后入库' : '预计入库'}</div><div className="mt-1 text-lg font-bold text-ink">{quantity(calculation.baseQuantity)} {material?.baseUnit}</div></div>
            <div><div className="text-xs text-slate-500">基础单位成本</div><div className="mt-1 text-lg font-bold text-brand">{unitPrice(calculation.unitCost)} 元／{material?.baseUnit}</div></div>
          </div>
          <label className="field-label">供应商（选填）
            <input className="field-input" value={supplier} onChange={e => setSupplier(e.target.value)} placeholder="供应商或进货渠道" maxLength={200} />
          </label>
          <label className="field-label">备注（选填）
            <textarea className="field-input min-h-20 resize-none" value={note} onChange={e => setNote(e.target.value)} placeholder="批次、运费或其他说明" maxLength={500} />
          </label>
          {totalPrice > 0 && <div className="text-right text-sm text-slate-500">本单合计 <span className="ml-2 text-lg font-bold text-ink">{money(totalPrice)}</span></div>}
          {error && <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          <DialogFooter>
            <button type="button" className="button-secondary" onClick={() => onOpenChange(false)}>取消</button>
            <button type="submit" className="button-primary" disabled={saving || !material}>
              {saving && <Loader2 className="size-4 animate-spin" />}{purchase ? '保存修改' : '确认入库'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

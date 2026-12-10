import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Material, MaterialInput } from '@/types'

const empty: MaterialInput = {
  sku: '', name: '', category: '', spec: '', baseUnit: '米', packageUnit: '件',
  unitsPerPackage: 1, retailPrice: 0, lowStock: 0,
}

export default function MaterialForm({ open, onOpenChange, material, onSave }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  material?: Material | null
  onSave: (input: MaterialInput) => Promise<void>
}) {
  const [form, setForm] = useState<MaterialInput>(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setError('')
      setForm(material ? {
        sku: material.sku, name: material.name, category: material.category, spec: material.spec,
        baseUnit: material.baseUnit, packageUnit: material.packageUnit,
        unitsPerPackage: material.unitsPerPackage, retailPrice: material.retailPrice, lowStock: material.lowStock,
      } : empty)
    }
  }, [open, material])

  const set = <K extends keyof MaterialInput>(key: K, value: MaterialInput[K]) => {
    setForm(current => ({ ...current, [key]: value }))
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave(form)
      onOpenChange(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{material ? '编辑材料资料' : '新增材料'}</DialogTitle>
          <DialogDescription>同一种材料的不同规格请分别建立编码，库存统一按基础单位保存。</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">材料编码
              <input className="field-input" value={form.sku} onChange={e => set('sku', e.target.value)} placeholder="例如 DL-BV25-R" required maxLength={50} />
            </label>
            <label className="field-label">材料名称
              <input className="field-input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="例如 铜芯电缆" required />
            </label>
            <label className="field-label">货物种类
              <input className="field-input" value={form.category} onChange={e => set('category', e.target.value)} placeholder="例如 电工材料" required list="category-list" />
              <datalist id="category-list"><option value="电工材料" /><option value="水暖材料" /><option value="五金耗材" /><option value="装修材料" /></datalist>
            </label>
            <label className="field-label">规格型号
              <input className="field-input" value={form.spec} onChange={e => set('spec', e.target.value)} placeholder="例如 BV 2.5mm² 红色" required />
            </label>
            <label className="field-label">基础库存／销售单位
              <input className="field-input" value={form.baseUnit} onChange={e => set('baseUnit', e.target.value)} required list="unit-list" />
              <datalist id="unit-list"><option value="米" /><option value="根" /><option value="盒" /><option value="个" /><option value="件" /><option value="千克" /></datalist>
            </label>
            <label className="field-label">采购包装单位
              <input className="field-input" value={form.packageUnit} onChange={e => set('packageUnit', e.target.value)} required list="package-list" />
              <datalist id="package-list"><option value="件" /><option value="箱" /><option value="盒" /><option value="包" /></datalist>
            </label>
            <label className="field-label">每{form.packageUnit || '包装'}包含多少{form.baseUnit || '基础单位'}
              <input className="field-input" type="number" min="0.001" step="0.001" value={form.unitsPerPackage} onChange={e => set('unitsPerPackage', Number(e.target.value))} required />
            </label>
            <label className="field-label">默认零售单价（元／{form.baseUnit || '单位'}）
              <input className="field-input" type="number" min="0" step="0.000001" value={form.retailPrice} onChange={e => set('retailPrice', Number(e.target.value))} required />
            </label>
            <label className="field-label">低库存预警（{form.baseUnit || '单位'}）
              <input className="field-input" type="number" min="0" step="0.001" value={form.lowStock} onChange={e => set('lowStock', Number(e.target.value))} required />
            </label>
          </div>
          <div className="rounded-lg bg-slate-100 px-4 py-3 text-sm leading-6 text-slate-600">
            换算示例：1 件＝100 米，进货 2 件即入库 200 米；历史单据不受以后修改默认价格影响。
          </div>
          {error && <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          <DialogFooter>
            <button type="button" className="button-secondary" onClick={() => onOpenChange(false)}>取消</button>
            <button type="submit" className="button-primary" disabled={saving}>
              {saving && <Loader2 className="size-4 animate-spin" />}{material ? '保存修改' : '创建材料'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

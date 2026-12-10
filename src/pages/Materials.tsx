import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Boxes, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { api, jsonOptions } from '@/api'
import { quantity, unitPrice } from '@/format'
import type { Material, MaterialInput } from '@/types'
import PageHeader from '@/components/PageHeader'
import MaterialForm from '@/components/MaterialForm'
import ConfirmDialog from '@/components/ConfirmDialog'
import EditDeleteActions from '@/components/EditDeleteActions'

export default function Materials() {
  const [items, setItems] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Material | null>(null)
  const [deleting, setDeleting] = useState<Material | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()

  const load = useCallback(async (term = '') => {
    setLoading(true)
    try {
      setItems(await api<Material[]>(`/api/materials?search=${encodeURIComponent(term)}`))
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '读取材料失败')
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (loading) return
    const editId = searchParams.get('edit')
    const deleteId = searchParams.get('delete')
    if (!editId && !deleteId) return
    const item = items.find(candidate => candidate.id === (editId || deleteId))
    if (item) {
      if (editId) {
        setEditing(item)
        setOpen(true)
      } else {
        setDeleting(item)
      }
    }
    setSearchParams({}, { replace: true })
  }, [items, loading, searchParams, setSearchParams])

  function openNew() {
    setEditing(null)
    setOpen(true)
  }

  function openEdit(item: Material) {
    setEditing(item)
    setOpen(true)
  }

  async function save(input: MaterialInput) {
    if (editing) {
      await api(`/api/materials/${editing.id}`, jsonOptions('PUT', input))
      toast.success('材料资料已更新')
    } else {
      await api('/api/materials', jsonOptions('POST', input))
      toast.success('材料已创建')
    }
    await load(search)
  }

  async function remove() {
    if (!deleting) return
    await api(`/api/materials/${deleting.id}`, { method: 'DELETE' })
    toast.success(`材料“${deleting.name}”及其关联记录已删除`)
    await load(search)
  }

  return (
    <div>
      <PageHeader title="材料资料" description="维护材料编码、种类、规格、包装换算和默认零售价格。" action={<button className="button-primary" onClick={openNew}><Plus className="size-4" />新增材料</button>} />
      <section className="panel overflow-hidden">
        <form className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row" onSubmit={event => { event.preventDefault(); void load(search) }}>
          <label className="relative flex-1"><span className="sr-only">搜索材料</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input className="field-input pl-9" value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索编码、名称、种类或规格" /></label>
          <button className="button-secondary" type="submit">查询</button>
          {search && <button className="button-ghost" type="button" onClick={() => { setSearch(''); void load('') }}>清空</button>}
        </form>
        {error && <div className="error-banner">{error}<button onClick={() => void load(search)}>重试</button></div>}
        {loading ? <div className="py-20 text-center text-slate-500">正在读取材料…</div> : items.length === 0 ? (
          <div className="empty-state"><Boxes className="size-9 text-slate-400" /><h2>没有找到材料</h2><p>调整搜索条件，或创建第一种材料。</p><button className="button-primary" onClick={openNew}><Plus className="size-4" />新增材料</button></div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="data-table">
                <thead><tr><th>材料</th><th>种类／规格</th><th>包装换算</th><th className="text-right">默认零售价</th><th className="text-right">操作</th></tr></thead>
                <tbody>{items.map(item => <tr key={item.id}>
                  <td><div className="font-semibold text-slate-800">{item.name}</div><div className="mt-1 font-mono text-xs text-slate-500">{item.sku}</div></td>
                  <td><div>{item.category}</div><div className="mt-1 text-xs text-slate-500">{item.spec}</div></td>
                  <td>1 {item.packageUnit}＝{quantity(item.unitsPerPackage)} {item.baseUnit}</td>
                  <td className="text-right font-medium">{unitPrice(item.retailPrice)} 元／{item.baseUnit}</td>
                  <td><EditDeleteActions label={item.name} onEdit={() => openEdit(item)} onDelete={() => setDeleting(item)} /></td>
                </tr>)}</tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 md:hidden">{items.map(item => <article key={item.id} className="p-4">
              <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-800">{item.name}</h2><p className="mt-1 font-mono text-xs text-slate-500">{item.sku}</p></div><EditDeleteActions compact label={item.name} onEdit={() => openEdit(item)} onDelete={() => setDeleting(item)} /></div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><span className="text-slate-500">种类规格</span><div className="mt-1">{item.category} · {item.spec}</div></div><div><span className="text-slate-500">零售价</span><div className="mt-1 font-medium">{unitPrice(item.retailPrice)} 元／{item.baseUnit}</div></div></div>
              <div className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">1 {item.packageUnit}＝{quantity(item.unitsPerPackage)} {item.baseUnit}</div>
            </article>)}</div>
          </>
        )}
      </section>
      <MaterialForm open={open} onOpenChange={setOpen} material={editing} onSave={save} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={value => { if (!value) setDeleting(null) }} title={`删除材料“${deleting?.name || ''}”？`} description="该材料的全部采购单、销售单和库存流水也会一并删除，库存统计将同步更新。此操作不可恢复。" onConfirm={remove} />
    </div>
  )
}

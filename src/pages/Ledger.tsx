import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Download, ListOrdered, Search } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import { fullDateTime, money, quantity, unitPrice } from '@/format'
import type { LedgerItem } from '@/types'
import PageHeader from '@/components/PageHeader'
import ConfirmDialog from '@/components/ConfirmDialog'
import EditDeleteActions from '@/components/EditDeleteActions'

function exportCsv(items: LedgerItem[]) {
  const rows = [
    ['时间', '类型', '单号', '材料编码', '材料名称', '规格', '数量变化', '单位', '变动后库存', '单价', '金额', '备注'],
    ...items.map(item => [fullDateTime(item.createdAt), item.type === 'PURCHASE' ? '采购入库' : '销售出库', item.docNo, item.sku, item.materialName, item.spec, item.quantityDelta, item.baseUnit, item.balanceAfter, item.unitPrice, item.amount, item.note]),
  ]
  const csv = rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `库存流水-${new Date().toISOString().slice(0, 10)}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function Ledger() {
  const [items, setItems] = useState<LedgerItem[]>([])
  const [search, setSearch] = useState('')
  const [type, setType] = useState('ALL')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState<LedgerItem | null>(null)
  const navigate = useNavigate()

  const load = useCallback(async () => {
    setLoading(true)
    try { setItems(await api<LedgerItem[]>('/api/ledger')); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : '读取流水失败') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const filtered = useMemo(() => items.filter(item => {
    const matches = `${item.docNo}${item.sku}${item.materialName}${item.spec}${item.note}`.toLowerCase().includes(search.toLowerCase())
    return matches && (type === 'ALL' || item.type === type)
  }), [items, search, type])

  function edit(item: LedgerItem) {
    navigate(`/${item.type === 'PURCHASE' ? 'purchases' : 'sales'}?edit=${encodeURIComponent(item.documentId)}`)
  }

  async function remove() {
    if (!deleting) return
    await api(`/api/${deleting.type === 'PURCHASE' ? 'purchases' : 'sales'}/${deleting.documentId}`, { method: 'DELETE' })
    toast.success(`单据 ${deleting.docNo} 及对应流水已删除，库存已重算`)
    await load()
  }

  return (
    <div>
      <PageHeader title="库存流水" description="按时间追溯库存变化；修改或删除流水会同步处理对应业务单据并重算库存。" action={<button className="button-primary" onClick={() => exportCsv(filtered)} disabled={filtered.length === 0}><Download className="size-4" />导出流水</button>} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <label className="relative max-w-md flex-1"><span className="sr-only">搜索流水</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input className="field-input pl-9" value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索单号、材料或备注" /></label>
        <select className="field-input sm:w-44" value={type} onChange={e => setType(e.target.value)} aria-label="流水类型"><option value="ALL">全部类型</option><option value="PURCHASE">采购入库</option><option value="SALE">销售出库</option></select>
      </div>
      <section className="panel overflow-hidden">
        {error && <div className="error-banner">{error}<button onClick={() => void load()}>重试</button></div>}
        {loading ? <div className="py-20 text-center text-slate-500">正在读取流水…</div> : filtered.length === 0 ? <div className="empty-state"><ListOrdered className="size-9 text-slate-400" /><h2>没有匹配的流水</h2><p>调整搜索条件或流水类型。</p></div> : (
          <>
            <div className="hidden overflow-x-auto md:block"><table className="data-table"><thead><tr><th>时间／单号</th><th>材料</th><th>类型</th><th className="text-right">数量变化</th><th className="text-right">变动后库存</th><th className="text-right">业务单价</th><th className="text-right">金额</th><th className="text-right">操作</th></tr></thead><tbody>
              {filtered.map(item => <tr key={item.id}><td><div className="text-xs text-slate-500">{fullDateTime(item.createdAt)}</div><div className="mt-1 font-mono text-xs font-semibold text-slate-700">{item.docNo}</div></td><td><div className="font-semibold text-slate-800">{item.materialName}</div><div className="mt-1 text-xs text-slate-500">{item.spec}</div></td><td>{item.type === 'PURCHASE' ? <span className="status-normal">采购入库</span> : <span className="status-sale">销售出库</span>}</td><td className={`text-right font-semibold ${item.type === 'PURCHASE' ? 'text-emerald-700' : 'text-orange-700'}`}>{item.quantityDelta > 0 ? '+' : ''}{quantity(item.quantityDelta)} {item.baseUnit}</td><td className="text-right">{quantity(item.balanceAfter)} {item.baseUnit}</td><td className="text-right">{unitPrice(item.unitPrice)}</td><td className="text-right font-medium">{money(item.amount)}</td><td><EditDeleteActions label={item.docNo} onEdit={() => edit(item)} onDelete={() => setDeleting(item)} /></td></tr>)}
            </tbody></table></div>
            <div className="divide-y divide-slate-100 md:hidden">{filtered.map(item => <article key={item.id} className="p-4"><div className="flex items-start justify-between gap-3"><div><div className="font-mono text-xs text-slate-500">{item.docNo}</div><h2 className="mt-1 font-semibold text-slate-800">{item.materialName}</h2><p className="mt-1 text-xs text-slate-500">{item.spec}</p></div><EditDeleteActions compact label={item.docNo} onEdit={() => edit(item)} onDelete={() => setDeleting(item)} /></div><div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><div className="text-xs text-slate-500">类型／数量</div><div className={`mt-1 font-semibold ${item.type === 'PURCHASE' ? 'text-emerald-700' : 'text-orange-700'}`}>{item.type === 'PURCHASE' ? '入库' : '出库'} {item.quantityDelta > 0 ? '+' : ''}{quantity(item.quantityDelta)}</div></div><div><div className="text-xs text-slate-500">结存</div><div className="mt-1">{quantity(item.balanceAfter)} {item.baseUnit}</div></div><div><div className="text-xs text-slate-500">金额</div><div className="mt-1">{money(item.amount)}</div></div></div><div className="mt-3 text-xs text-slate-500">{fullDateTime(item.createdAt)}</div></article>)}</div>
          </>
        )}
      </section>
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={value => { if (!value) setDeleting(null) }} title={`删除流水及单据 ${deleting?.docNo || ''}？`} description="对应采购单或销售单会一并删除，系统随后重算该材料的库存、后续销售成本和毛利。若会导致历史库存不足，删除会被拒绝。此操作不可恢复。" onConfirm={remove} />
    </div>
  )
}

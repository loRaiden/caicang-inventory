import { Pencil, Trash2 } from 'lucide-react'

export default function EditDeleteActions({ label, onEdit, onDelete, compact = false }: {
  label: string
  onEdit: () => void
  onDelete: () => void
  compact?: boolean
}) {
  if (compact) {
    return (
      <div className="flex shrink-0 gap-1">
        <button type="button" className="icon-button" aria-label={`修改${label}`} title="修改" onClick={onEdit}><Pencil className="size-4" /></button>
        <button type="button" className="icon-button text-red-600 hover:bg-red-50 hover:text-red-700" aria-label={`删除${label}`} title="删除" onClick={onDelete}><Trash2 className="size-4" /></button>
      </div>
    )
  }
  return (
    <div className="flex justify-end gap-1 whitespace-nowrap">
      <button type="button" className="button-ghost" onClick={onEdit}><Pencil className="size-4" />修改</button>
      <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-red-600 transition-colors hover:bg-red-50" onClick={onDelete}><Trash2 className="size-4" />删除</button>
    </div>
  )
}

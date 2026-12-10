import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import {
  ArrowDownToLine, ArrowUpFromLine, Boxes, DatabaseBackup, LayoutDashboard,
  ListOrdered, Menu, PackageSearch, Warehouse,
} from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

const navigation = [
  { to: '/', label: '工作台', icon: LayoutDashboard, end: true },
  { to: '/inventory', label: '库存查询', icon: PackageSearch },
  { to: '/materials', label: '材料资料', icon: Boxes },
  { to: '/purchases', label: '采购入库', icon: ArrowDownToLine },
  { to: '/sales', label: '销售出库', icon: ArrowUpFromLine },
  { to: '/ledger', label: '库存流水', icon: ListOrdered },
]

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-xl bg-brand text-white shadow-sm">
        <Warehouse className="size-5" strokeWidth={1.8} />
      </span>
      <div>
        <div className="text-[17px] font-bold tracking-wide text-ink">材仓管家</div>
        <div className="text-xs text-slate-500">材料进销存系统</div>
      </div>
    </div>
  )
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="mt-8 space-y-1" aria-label="主导航">
      {navigation.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}
        >
          <Icon className="size-[18px]" strokeWidth={1.8} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200/80 bg-surface px-5 py-6 lg:flex">
        <Brand />
        <Navigation />
        <div className="mt-auto rounded-xl bg-slate-100/80 p-4 text-xs leading-5 text-slate-600">
          <div className="mb-1 flex items-center gap-2 font-semibold text-slate-800">
            <span className="size-2 rounded-full bg-emerald-500" />本地数据已持久化
          </div>
          数据保存在电脑数据库文件中，请定期下载备份。
        </div>
      </aside>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-surface/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <button className="icon-button lg:hidden" aria-label="打开导航菜单">
                  <Menu className="size-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-6">
                <SheetHeader className="text-left">
                  <SheetTitle><Brand /></SheetTitle>
                </SheetHeader>
                <Navigation onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
            <div className="lg:hidden"><Brand /></div>
            <div className="hidden items-center gap-2 text-sm text-slate-500 lg:flex">
              <span className="size-1.5 rounded-full bg-brand" />
              单仓库 · 管理员工作台
            </div>
          </div>
          <a href="/api/backup" className="button-secondary" download>
            <DatabaseBackup className="size-4" />
            <span className="hidden sm:inline">下载数据备份</span>
            <span className="sm:hidden">备份</span>
          </a>
        </header>
        <main className="mx-auto w-full max-w-[1500px] p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

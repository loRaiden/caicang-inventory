export type Material = {
  id: string
  sku: string
  name: string
  category: string
  spec: string
  baseUnit: string
  packageUnit: string
  unitsPerPackage: number
  retailPrice: number
  lowStock: number
  stock: number
  averageCost: number
  stockValue: number
  archived: boolean
  createdAt: string
  updatedAt: string
}

export type MaterialInput = Pick<Material,
  'sku' | 'name' | 'category' | 'spec' | 'baseUnit' | 'packageUnit' |
  'unitsPerPackage' | 'retailPrice' | 'lowStock'>

export type Purchase = {
  id: string
  docNo: string
  materialId: string
  materialName: string
  sku: string
  spec: string
  baseUnit: string
  packageUnit: string
  supplier: string
  packageQuantity: number
  baseQuantity: number
  totalPrice: number
  unitCost: number
  note: string
  createdAt: string
}

export type Sale = {
  id: string
  docNo: string
  materialId: string
  materialName: string
  sku: string
  spec: string
  baseUnit: string
  customer: string
  quantity: number
  unitPrice: number
  totalPrice: number
  costPrice: number
  costAmount: number
  profit: number
  note: string
  createdAt: string
}

export type LedgerItem = {
  id: string
  documentId: string
  materialId: string
  type: 'PURCHASE' | 'SALE'
  docNo: string
  materialName: string
  sku: string
  spec: string
  baseUnit: string
  quantityDelta: number
  balanceAfter: number
  unitPrice: number
  amount: number
  note: string
  createdAt: string
}

export type RecentItem = Pick<LedgerItem,
  'type' | 'docNo' | 'materialName' | 'baseUnit' | 'quantityDelta' | 'amount' | 'createdAt'>

export type DashboardData = {
  materialCount: number
  stockValue: number
  lowStockCount: number
  todaySales: number
  todayProfit: number
  todayOrders: number
  recent: RecentItem[]
  lowStock: Material[]
  salesByDay: { day: string; amount: number }[]
}

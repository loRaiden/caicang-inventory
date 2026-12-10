/* eslint-disable @typescript-eslint/no-explicit-any -- node:sqlite 查询返回动态行，出口统一转换为业务类型 */
import { db, documentNo, newId, toCents, toMicro, toMilli } from './db'

type MaterialInput = {
  sku: string
  name: string
  category: string
  spec: string
  baseUnit: string
  packageUnit: string
  unitsPerPackage: number
  retailPrice: number
  lowStock: number
}

type PurchaseInput = {
  materialId: string
  packageQuantity: number
  totalPrice: number
  supplier?: string
  note?: string
  clientToken: string
}

type SaleInput = {
  materialId: string
  quantity: number
  unitPrice: number
  customer?: string
  note?: string
  clientToken: string
}

type PurchaseUpdateInput = Omit<PurchaseInput, 'materialId' | 'clientToken'>
type SaleUpdateInput = Omit<SaleInput, 'materialId' | 'clientToken'>

function requiredText(value: unknown, label: string, max = 100) {
  const text = String(value ?? '').trim()
  if (!text || text.length > max) {
    throw Object.assign(new Error(`${label}不能为空，且不能超过 ${max} 个字符`), { status: 400 })
  }
  return text
}

function optionalText(value: unknown, max = 200) {
  const text = String(value ?? '').trim()
  if (text.length > max) throw Object.assign(new Error(`备注或往来单位不能超过 ${max} 个字符`), { status: 400 })
  return text
}

function materialFromRow(row: any) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    spec: row.spec,
    baseUnit: row.base_unit,
    packageUnit: row.package_unit,
    unitsPerPackage: row.package_size_milli / 1000,
    retailPrice: row.retail_price_micro / 1_000_000,
    lowStock: row.low_stock_milli / 1000,
    stock: row.stock_milli / 1000,
    averageCost: row.avg_cost_micro / 1_000_000,
    stockValue: Math.round(row.stock_milli * row.avg_cost_micro / 10_000_000) / 100,
    archived: Boolean(row.archived),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function purchaseFromRow(row: any) {
  return {
    id: row.id,
    docNo: row.doc_no,
    materialId: row.material_id,
    materialName: row.material_name,
    sku: row.sku,
    spec: row.spec,
    baseUnit: row.base_unit,
    packageUnit: row.package_unit,
    supplier: row.supplier,
    packageQuantity: row.package_qty_milli / 1000,
    baseQuantity: row.base_qty_milli / 1000,
    totalPrice: row.total_cents / 100,
    unitCost: row.unit_cost_micro / 1_000_000,
    note: row.note,
    createdAt: row.created_at,
  }
}

function saleFromRow(row: any) {
  return {
    id: row.id,
    docNo: row.doc_no,
    materialId: row.material_id,
    materialName: row.material_name,
    sku: row.sku,
    spec: row.spec,
    baseUnit: row.base_unit,
    customer: row.customer,
    quantity: row.qty_milli / 1000,
    unitPrice: row.unit_price_micro / 1_000_000,
    totalPrice: row.total_cents / 100,
    costPrice: row.cost_micro_snapshot / 1_000_000,
    costAmount: row.cost_cents / 100,
    profit: row.profit_cents / 100,
    note: row.note,
    createdAt: row.created_at,
  }
}

export function getMaterials(search = '') {
  const term = `%${search.trim()}%`
  return db.prepare(`
    SELECT * FROM materials
    WHERE archived = 0 AND (sku LIKE ? OR name LIKE ? OR category LIKE ? OR spec LIKE ?)
    ORDER BY category, name, spec
  `).all(term, term, term, term).map(materialFromRow)
}

function getMaterialRow(id: string) {
  const row = db.prepare('SELECT * FROM materials WHERE id = ? AND archived = 0').get(id) as any
  if (!row) throw Object.assign(new Error('材料不存在或已停用'), { status: 404 })
  return row
}

export function createMaterial(input: MaterialInput) {
  const id = newId()
  const now = new Date().toISOString()
  const values = {
    sku: requiredText(input.sku, '材料编码', 50),
    name: requiredText(input.name, '材料名称'),
    category: requiredText(input.category, '货物种类', 50),
    spec: requiredText(input.spec, '规格'),
    baseUnit: requiredText(input.baseUnit, '基础单位', 20),
    packageUnit: requiredText(input.packageUnit, '采购包装单位', 20),
    packageSize: toMilli(input.unitsPerPackage, '每包装包含的基础单位数量'),
    retailPrice: toMicro(input.retailPrice, '零售单价', true),
    lowStock: toMilli(input.lowStock, '库存预警值', true),
  }
  try {
    db.prepare(`
      INSERT INTO materials (
        id, sku, name, category, spec, base_unit, package_unit, package_size_milli,
        retail_price_micro, low_stock_milli, stock_milli, avg_cost_micro, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
    `).run(id, values.sku, values.name, values.category, values.spec, values.baseUnit,
      values.packageUnit, values.packageSize, values.retailPrice, values.lowStock, now, now)
  } catch (error: any) {
    if (String(error.message).includes('UNIQUE')) {
      throw Object.assign(new Error('材料编码已存在，请更换编码'), { status: 409 })
    }
    throw error
  }
  return materialFromRow(getMaterialRow(id))
}

export function updateMaterial(id: string, input: MaterialInput) {
  getMaterialRow(id)
  const now = new Date().toISOString()
  const values = {
    sku: requiredText(input.sku, '材料编码', 50),
    name: requiredText(input.name, '材料名称'),
    category: requiredText(input.category, '货物种类', 50),
    spec: requiredText(input.spec, '规格'),
    baseUnit: requiredText(input.baseUnit, '基础单位', 20),
    packageUnit: requiredText(input.packageUnit, '采购包装单位', 20),
    packageSize: toMilli(input.unitsPerPackage, '每包装包含的基础单位数量'),
    retailPrice: toMicro(input.retailPrice, '零售单价', true),
    lowStock: toMilli(input.lowStock, '库存预警值', true),
  }
  try {
    db.prepare(`
      UPDATE materials SET sku=?, name=?, category=?, spec=?, base_unit=?, package_unit=?,
        package_size_milli=?, retail_price_micro=?, low_stock_milli=?, updated_at=?
      WHERE id=?
    `).run(values.sku, values.name, values.category, values.spec, values.baseUnit,
      values.packageUnit, values.packageSize, values.retailPrice, values.lowStock, now, id)
  } catch (error: any) {
    if (String(error.message).includes('UNIQUE')) {
      throw Object.assign(new Error('材料编码已存在，请更换编码'), { status: 409 })
    }
    throw error
  }
  return materialFromRow(getMaterialRow(id))
}

export function deleteMaterial(id: string) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const material = getMaterialRow(id)
    db.prepare('DELETE FROM stock_ledger WHERE material_id=?').run(id)
    db.prepare('DELETE FROM sales WHERE material_id=?').run(id)
    db.prepare('DELETE FROM purchases WHERE material_id=?').run(id)
    db.prepare('DELETE FROM materials WHERE id=?').run(id)
    db.exec('COMMIT')
    return { ok: true, name: material.name }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

// 历史单据发生变化时，按原流水顺序重算，确保库存、成本快照和毛利一致。
function recalculateMaterial(materialId: string) {
  const material = getMaterialRow(materialId)
  let stock = 0
  let averageCost = 0
  const entries = db.prepare(`
    SELECT rowid AS sequence, * FROM stock_ledger
    WHERE material_id=? ORDER BY created_at, rowid
  `).all(materialId) as any[]

  for (const entry of entries) {
    if (entry.type === 'PURCHASE') {
      const purchase = db.prepare('SELECT * FROM purchases WHERE id=?').get(entry.document_id) as any
      if (!purchase) throw Object.assign(new Error('入库单与库存流水不一致'), { status: 500 })
      const baseQty = purchase.base_qty_milli as number
      const unitCost = purchase.unit_cost_micro as number
      const nextStock = stock + baseQty
      averageCost = Math.round((stock * averageCost + baseQty * unitCost) / nextStock)
      stock = nextStock
      db.prepare(`
        UPDATE stock_ledger SET qty_delta_milli=?, balance_after_milli=?, unit_price_micro=?, amount_cents=?, note=?
        WHERE id=?
      `).run(baseQty, stock, unitCost, purchase.total_cents, purchase.note || purchase.supplier, entry.id)
    } else {
      const sale = db.prepare('SELECT * FROM sales WHERE id=?').get(entry.document_id) as any
      if (!sale) throw Object.assign(new Error('销售单与库存流水不一致'), { status: 500 })
      const qty = sale.qty_milli as number
      if (stock < qty) {
        throw Object.assign(new Error(
          `修改会导致销售单 ${sale.doc_no} 库存不足：届时仅剩 ${stock / 1000} ${material.base_unit}，需要 ${qty / 1000} ${material.base_unit}`,
        ), { status: 409, available: stock / 1000 })
      }
      const totalCents = Math.round(qty * sale.unit_price_micro / 10_000_000)
      const costCents = Math.round(qty * averageCost / 10_000_000)
      stock -= qty
      db.prepare(`
        UPDATE sales SET total_cents=?, cost_micro_snapshot=?, cost_cents=?, profit_cents=? WHERE id=?
      `).run(totalCents, averageCost, costCents, totalCents - costCents, sale.id)
      db.prepare(`
        UPDATE stock_ledger SET qty_delta_milli=?, balance_after_milli=?, unit_price_micro=?, amount_cents=?, note=?
        WHERE id=?
      `).run(-qty, stock, sale.unit_price_micro, totalCents, sale.note || sale.customer, entry.id)
    }
  }

  db.prepare('UPDATE materials SET stock_milli=?, avg_cost_micro=?, updated_at=? WHERE id=?')
    .run(stock, averageCost, new Date().toISOString(), materialId)
}

const purchaseSelect = `
  SELECT p.*, m.name material_name, m.sku, m.spec, m.base_unit, m.package_unit
  FROM purchases p JOIN materials m ON m.id = p.material_id
`

export function getPurchases() {
  return db.prepare(`${purchaseSelect} ORDER BY p.created_at DESC LIMIT 100`).all().map(purchaseFromRow)
}

function purchaseByToken(token: string) {
  const row = db.prepare(`${purchaseSelect} WHERE p.client_token = ?`).get(token) as any
  return row ? purchaseFromRow(row) : null
}

export function createPurchase(input: PurchaseInput) {
  const token = requiredText(input.clientToken, '请求标识', 80)
  const duplicate = purchaseByToken(token)
  if (duplicate) return duplicate
  const packageQty = toMilli(input.packageQuantity, '进货件数')
  const totalCents = toCents(input.totalPrice, '进货总额')
  const id = newId()
  const docNo = documentNo('PO')
  const now = new Date().toISOString()
  const supplier = optionalText(input.supplier)
  const note = optionalText(input.note, 500)

  db.exec('BEGIN IMMEDIATE')
  try {
    const material = getMaterialRow(input.materialId)
    const baseQty = Math.round(packageQty * material.package_size_milli / 1000)
    if (baseQty <= 0) throw Object.assign(new Error('换算后的入库数量必须大于 0'), { status: 400 })
    const unitCost = Math.round(totalCents * 10_000_000 / baseQty)
    const oldStock = material.stock_milli as number
    const newStock = oldStock + baseQty
    const newAverage = Math.round((oldStock * material.avg_cost_micro + baseQty * unitCost) / newStock)
    db.prepare('UPDATE materials SET stock_milli=?, avg_cost_micro=?, updated_at=? WHERE id=?')
      .run(newStock, newAverage, now, material.id)
    db.prepare(`
      INSERT INTO purchases (id, doc_no, client_token, material_id, supplier, package_qty_milli,
        base_qty_milli, total_cents, unit_cost_micro, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, docNo, token, material.id, supplier, packageQty, baseQty, totalCents, unitCost, note, now)
    db.prepare(`
      INSERT INTO stock_ledger (id, material_id, type, document_id, doc_no, qty_delta_milli,
        balance_after_milli, unit_price_micro, amount_cents, note, created_at)
      VALUES (?, ?, 'PURCHASE', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(newId(), material.id, id, docNo, baseQty, newStock, unitCost, totalCents, note || supplier, now)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return purchaseFromRow(db.prepare(`${purchaseSelect} WHERE p.id=?`).get(id))
}

export function updatePurchase(id: string, input: PurchaseUpdateInput) {
  const packageQty = toMilli(input.packageQuantity, '进货件数')
  const totalCents = toCents(input.totalPrice, '进货总额')
  const supplier = optionalText(input.supplier)
  const note = optionalText(input.note, 500)

  db.exec('BEGIN IMMEDIATE')
  try {
    const existing = db.prepare('SELECT * FROM purchases WHERE id=?').get(id) as any
    if (!existing) throw Object.assign(new Error('入库单不存在'), { status: 404 })
    // 保留原单包装换算关系，避免材料资料的后续修改改写历史数量。
    const baseQty = Math.round(packageQty * existing.base_qty_milli / existing.package_qty_milli)
    if (baseQty <= 0) throw Object.assign(new Error('换算后的入库数量必须大于 0'), { status: 400 })
    const unitCost = Math.round(totalCents * 10_000_000 / baseQty)
    db.prepare(`
      UPDATE purchases SET package_qty_milli=?, base_qty_milli=?, total_cents=?, unit_cost_micro=?, supplier=?, note=?
      WHERE id=?
    `).run(packageQty, baseQty, totalCents, unitCost, supplier, note, id)
    recalculateMaterial(existing.material_id)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return purchaseFromRow(db.prepare(`${purchaseSelect} WHERE p.id=?`).get(id))
}

export function deletePurchase(id: string) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const existing = db.prepare('SELECT * FROM purchases WHERE id=?').get(id) as any
    if (!existing) throw Object.assign(new Error('入库单不存在'), { status: 404 })
    db.prepare("DELETE FROM stock_ledger WHERE type='PURCHASE' AND document_id=?").run(id)
    db.prepare('DELETE FROM purchases WHERE id=?').run(id)
    recalculateMaterial(existing.material_id)
    db.exec('COMMIT')
    return { ok: true }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

const saleSelect = `
  SELECT s.*, m.name material_name, m.sku, m.spec, m.base_unit
  FROM sales s JOIN materials m ON m.id = s.material_id
`

export function getSales() {
  return db.prepare(`${saleSelect} ORDER BY s.created_at DESC LIMIT 100`).all().map(saleFromRow)
}

function saleByToken(token: string) {
  const row = db.prepare(`${saleSelect} WHERE s.client_token = ?`).get(token) as any
  return row ? saleFromRow(row) : null
}

export function createSale(input: SaleInput) {
  const token = requiredText(input.clientToken, '请求标识', 80)
  const duplicate = saleByToken(token)
  if (duplicate) return duplicate
  const qty = toMilli(input.quantity, '销售数量')
  const unitPrice = toMicro(input.unitPrice, '实际零售单价')
  const id = newId()
  const docNo = documentNo('SO')
  const now = new Date().toISOString()
  const customer = optionalText(input.customer)
  const note = optionalText(input.note, 500)

  db.exec('BEGIN IMMEDIATE')
  try {
    const material = getMaterialRow(input.materialId)
    if (material.stock_milli < qty) {
      throw Object.assign(new Error(`库存不足：当前仅剩 ${material.stock_milli / 1000} ${material.base_unit}`), {
        status: 409,
        available: material.stock_milli / 1000,
      })
    }
    const totalCents = Math.round(qty * unitPrice / 10_000_000)
    const costCents = Math.round(qty * material.avg_cost_micro / 10_000_000)
    const profitCents = totalCents - costCents
    const balance = material.stock_milli - qty
    const result = db.prepare('UPDATE materials SET stock_milli=?, updated_at=? WHERE id=? AND stock_milli>=?')
      .run(balance, now, material.id, qty)
    if (result.changes !== 1) throw Object.assign(new Error('库存已发生变化，请重新提交'), { status: 409 })
    db.prepare(`
      INSERT INTO sales (id, doc_no, client_token, material_id, customer, qty_milli,
        unit_price_micro, total_cents, cost_micro_snapshot, cost_cents, profit_cents, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, docNo, token, material.id, customer, qty, unitPrice, totalCents,
      material.avg_cost_micro, costCents, profitCents, note, now)
    db.prepare(`
      INSERT INTO stock_ledger (id, material_id, type, document_id, doc_no, qty_delta_milli,
        balance_after_milli, unit_price_micro, amount_cents, note, created_at)
      VALUES (?, ?, 'SALE', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(newId(), material.id, id, docNo, -qty, balance, unitPrice, totalCents, note || customer, now)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return saleFromRow(db.prepare(`${saleSelect} WHERE s.id=?`).get(id))
}

export function updateSale(id: string, input: SaleUpdateInput) {
  const qty = toMilli(input.quantity, '销售数量')
  const unitPrice = toMicro(input.unitPrice, '实际零售单价')
  const customer = optionalText(input.customer)
  const note = optionalText(input.note, 500)

  db.exec('BEGIN IMMEDIATE')
  try {
    const existing = db.prepare('SELECT * FROM sales WHERE id=?').get(id) as any
    if (!existing) throw Object.assign(new Error('销售单不存在'), { status: 404 })
    db.prepare('UPDATE sales SET qty_milli=?, unit_price_micro=?, customer=?, note=? WHERE id=?')
      .run(qty, unitPrice, customer, note, id)
    recalculateMaterial(existing.material_id)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return saleFromRow(db.prepare(`${saleSelect} WHERE s.id=?`).get(id))
}

export function deleteSale(id: string) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const existing = db.prepare('SELECT * FROM sales WHERE id=?').get(id) as any
    if (!existing) throw Object.assign(new Error('销售单不存在'), { status: 404 })
    db.prepare("DELETE FROM stock_ledger WHERE type='SALE' AND document_id=?").run(id)
    db.prepare('DELETE FROM sales WHERE id=?').run(id)
    recalculateMaterial(existing.material_id)
    db.exec('COMMIT')
    return { ok: true }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function getLedger() {
  return db.prepare(`
    SELECT l.*, m.name material_name, m.sku, m.spec, m.base_unit
    FROM stock_ledger l JOIN materials m ON m.id=l.material_id
    ORDER BY l.created_at DESC LIMIT 150
  `).all().map((row: any) => ({
    id: row.id,
    documentId: row.document_id,
    materialId: row.material_id,
    type: row.type,
    docNo: row.doc_no,
    materialName: row.material_name,
    sku: row.sku,
    spec: row.spec,
    baseUnit: row.base_unit,
    quantityDelta: row.qty_delta_milli / 1000,
    balanceAfter: row.balance_after_milli / 1000,
    unitPrice: row.unit_price_micro / 1_000_000,
    amount: row.amount_cents / 100,
    note: row.note,
    createdAt: row.created_at,
  }))
}

export function getDashboard() {
  const summary = db.prepare(`
    SELECT COUNT(*) material_count,
      COALESCE(SUM(stock_milli * avg_cost_micro / 10000000.0), 0) stock_value_cents,
      COALESCE(SUM(CASE WHEN stock_milli <= low_stock_milli THEN 1 ELSE 0 END), 0) low_stock_count
    FROM materials WHERE archived=0
  `).get() as any
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const today = db.prepare(`
    SELECT COALESCE(SUM(total_cents),0) sales_cents, COALESCE(SUM(profit_cents),0) profit_cents,
      COUNT(*) order_count FROM sales WHERE created_at>=?
  `).get(start.toISOString()) as any
  const recent = db.prepare(`
    SELECT l.type, l.doc_no, l.qty_delta_milli, l.amount_cents, l.created_at,
      m.name material_name, m.base_unit
    FROM stock_ledger l JOIN materials m ON m.id=l.material_id
    ORDER BY l.created_at DESC LIMIT 7
  `).all().map((row: any) => ({
    type: row.type,
    docNo: row.doc_no,
    materialName: row.material_name,
    baseUnit: row.base_unit,
    quantityDelta: row.qty_delta_milli / 1000,
    amount: row.amount_cents / 100,
    createdAt: row.created_at,
  }))
  const lowStock = db.prepare(`
    SELECT * FROM materials WHERE archived=0 AND stock_milli<=low_stock_milli
    ORDER BY stock_milli * 1.0 / NULLIF(low_stock_milli,0) LIMIT 5
  `).all().map(materialFromRow)
  const salesByDay = Array.from({ length: 7 }, (_, index) => {
    const day = new Date()
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() - (6 - index))
    const next = new Date(day)
    next.setDate(next.getDate() + 1)
    const row = db.prepare('SELECT COALESCE(SUM(total_cents),0) amount FROM sales WHERE created_at>=? AND created_at<?')
      .get(day.toISOString(), next.toISOString()) as any
    return { day: `${day.getMonth() + 1}/${day.getDate()}`, amount: row.amount / 100 }
  })
  return {
    materialCount: summary.material_count,
    stockValue: Math.round(summary.stock_value_cents) / 100,
    lowStockCount: summary.low_stock_count,
    todaySales: today.sales_cents / 100,
    todayProfit: today.profit_cents / 100,
    todayOrders: today.order_count,
    recent,
    lowStock,
    salesByDay,
  }
}

export function seedDemoData() {
  const count = db.prepare('SELECT COUNT(*) count FROM materials').get() as any
  if (count.count > 0) return
  const cable = createMaterial({
    sku: 'DL-BV25-R', name: '铜芯电缆', category: '电工材料', spec: 'BV 2.5mm² 红色',
    baseUnit: '米', packageUnit: '件', unitsPerPackage: 100, retailPrice: 15, lowStock: 50,
  })
  const pipe = createMaterial({
    sku: 'PVC-DN25', name: 'PVC 给水管', category: '水暖材料', spec: 'DN25 × 3.5m',
    baseUnit: '根', packageUnit: '件', unitsPerPackage: 10, retailPrice: 45, lowStock: 20,
  })
  const screw = createMaterial({
    sku: 'LS-M8-80', name: '膨胀螺丝', category: '五金耗材', spec: 'M8 × 80mm',
    baseUnit: '盒', packageUnit: '件', unitsPerPackage: 20, retailPrice: 36, lowStock: 15,
  })
  const joint = createMaterial({
    sku: 'PPR-DN25', name: 'PPR 直接头', category: '水暖材料', spec: 'DN25',
    baseUnit: '个', packageUnit: '盒', unitsPerPackage: 100, retailPrice: 2.8, lowStock: 200,
  })
  createPurchase({ materialId: cable.id, packageQuantity: 2, totalPrice: 2000, supplier: '宏达电料商行', note: '首批采购', clientToken: newId() })
  createPurchase({ materialId: pipe.id, packageQuantity: 5, totalPrice: 1600, supplier: '顺通水暖', clientToken: newId() })
  createPurchase({ materialId: screw.id, packageQuantity: 3, totalPrice: 1440, supplier: '永固五金', clientToken: newId() })
  createPurchase({ materialId: joint.id, packageQuantity: 5, totalPrice: 900, supplier: '顺通水暖', clientToken: newId() })
  createSale({ materialId: cable.id, quantity: 12.5, unitPrice: 15, customer: '现场零售', clientToken: newId() })
  createSale({ materialId: pipe.id, quantity: 3, unitPrice: 45, customer: '现场零售', clientToken: newId() })
  createSale({ materialId: screw.id, quantity: 4, unitPrice: 36, customer: '现场零售', clientToken: newId() })
  createSale({ materialId: joint.id, quantity: 45, unitPrice: 2.8, customer: '现场零售', clientToken: newId() })
}

import path from 'node:path'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

export const databasePath = process.env.DB_PATH || path.resolve('data/warehouse.db')
if (databasePath !== ':memory:') {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true })
}

export const db = new DatabaseSync(databasePath)
db.exec('PRAGMA foreign_keys = ON;')
db.exec('PRAGMA busy_timeout = 5000;')
if (databasePath !== ':memory:') db.exec('PRAGMA journal_mode = WAL;')

db.exec(`
  CREATE TABLE IF NOT EXISTS materials (
    id TEXT PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    spec TEXT NOT NULL,
    base_unit TEXT NOT NULL,
    package_unit TEXT NOT NULL,
    package_size_milli INTEGER NOT NULL CHECK(package_size_milli > 0),
    retail_price_micro INTEGER NOT NULL CHECK(retail_price_micro >= 0),
    low_stock_milli INTEGER NOT NULL DEFAULT 0 CHECK(low_stock_milli >= 0),
    stock_milli INTEGER NOT NULL DEFAULT 0,
    avg_cost_micro INTEGER NOT NULL DEFAULT 0 CHECK(avg_cost_micro >= 0),
    archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    doc_no TEXT NOT NULL UNIQUE,
    client_token TEXT NOT NULL UNIQUE,
    material_id TEXT NOT NULL REFERENCES materials(id),
    supplier TEXT NOT NULL DEFAULT '',
    package_qty_milli INTEGER NOT NULL CHECK(package_qty_milli > 0),
    base_qty_milli INTEGER NOT NULL CHECK(base_qty_milli > 0),
    total_cents INTEGER NOT NULL CHECK(total_cents >= 0),
    unit_cost_micro INTEGER NOT NULL CHECK(unit_cost_micro >= 0),
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sales (
    id TEXT PRIMARY KEY,
    doc_no TEXT NOT NULL UNIQUE,
    client_token TEXT NOT NULL UNIQUE,
    material_id TEXT NOT NULL REFERENCES materials(id),
    customer TEXT NOT NULL DEFAULT '',
    qty_milli INTEGER NOT NULL CHECK(qty_milli > 0),
    unit_price_micro INTEGER NOT NULL CHECK(unit_price_micro > 0),
    total_cents INTEGER NOT NULL CHECK(total_cents >= 0),
    cost_micro_snapshot INTEGER NOT NULL CHECK(cost_micro_snapshot >= 0),
    cost_cents INTEGER NOT NULL CHECK(cost_cents >= 0),
    profit_cents INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS stock_ledger (
    id TEXT PRIMARY KEY,
    material_id TEXT NOT NULL REFERENCES materials(id),
    type TEXT NOT NULL CHECK(type IN ('PURCHASE', 'SALE')),
    document_id TEXT NOT NULL,
    doc_no TEXT NOT NULL,
    qty_delta_milli INTEGER NOT NULL,
    balance_after_milli INTEGER NOT NULL,
    unit_price_micro INTEGER NOT NULL,
    amount_cents INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_materials_category ON materials(category);
  CREATE INDEX IF NOT EXISTS idx_purchases_material ON purchases(material_id);
  CREATE INDEX IF NOT EXISTS idx_sales_material ON sales(material_id);
  CREATE INDEX IF NOT EXISTS idx_sales_created ON sales(created_at);
  CREATE INDEX IF NOT EXISTS idx_ledger_material ON stock_ledger(material_id);
  CREATE INDEX IF NOT EXISTS idx_ledger_created ON stock_ledger(created_at);
`)

export function newId() {
  return crypto.randomUUID()
}

export function documentNo(prefix: 'PO' | 'SO') {
  const d = new Date()
  const stamp = [
    d.getFullYear().toString().slice(-2),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('')
  return `${prefix}${stamp}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
}

export function toMilli(value: unknown, label: string, allowZero = false) {
  const number = Number(value)
  if (!Number.isFinite(number) || (allowZero ? number < 0 : number <= 0)) {
    throw Object.assign(new Error(`${label}必须是${allowZero ? '不小于 0' : '大于 0'}的数字`), { status: 400 })
  }
  const result = Math.round(number * 1000)
  if (!Number.isSafeInteger(result)) throw Object.assign(new Error(`${label}超出允许范围`), { status: 400 })
  return result
}

export function toMicro(value: unknown, label: string, allowZero = false) {
  const number = Number(value)
  if (!Number.isFinite(number) || (allowZero ? number < 0 : number <= 0)) {
    throw Object.assign(new Error(`${label}必须是${allowZero ? '不小于 0' : '大于 0'}的数字`), { status: 400 })
  }
  const result = Math.round(number * 1_000_000)
  if (!Number.isSafeInteger(result)) throw Object.assign(new Error(`${label}超出允许范围`), { status: 400 })
  return result
}

export function toCents(value: unknown, label: string) {
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0) {
    throw Object.assign(new Error(`${label}必须是不小于 0 的数字`), { status: 400 })
  }
  const result = Math.round(number * 100)
  if (!Number.isSafeInteger(result)) throw Object.assign(new Error(`${label}超出允许范围`), { status: 400 })
  return result
}

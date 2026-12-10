import express from 'express'
import path from 'node:path'
import fs from 'node:fs'
import { databasePath, db } from './db'
import {
  createMaterial,
  createPurchase,
  createSale,
  deleteMaterial,
  deletePurchase,
  deleteSale,
  getDashboard,
  getLedger,
  getMaterials,
  getPurchases,
  getSales,
  updateMaterial,
  updatePurchase,
  updateSale,
} from './service'

const port = 0
const host = '127.0.0.1'

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, database: 'sqlite', time: new Date().toISOString() })
})
app.get('/api/dashboard', (_req, res) => res.json(getDashboard()))
app.get('/api/materials', (req, res) => res.json(getMaterials(String(req.query.search || ''))))
app.post('/api/materials', (req, res) => res.status(201).json(createMaterial(req.body)))
app.put('/api/materials/:id', (req, res) => res.json(updateMaterial(req.params.id, req.body)))
app.delete('/api/materials/:id', (req, res) => res.json(deleteMaterial(req.params.id)))
app.get('/api/purchases', (_req, res) => res.json(getPurchases()))
app.post('/api/purchases', (req, res) => res.status(201).json(createPurchase(req.body)))
app.put('/api/purchases/:id', (req, res) => res.json(updatePurchase(req.params.id, req.body)))
app.delete('/api/purchases/:id', (req, res) => res.json(deletePurchase(req.params.id)))
app.get('/api/sales', (_req, res) => res.json(getSales()))
app.post('/api/sales', (req, res) => res.status(201).json(createSale(req.body)))
app.put('/api/sales/:id', (req, res) => res.json(updateSale(req.params.id, req.body)))
app.delete('/api/sales/:id', (req, res) => res.json(deleteSale(req.params.id)))
app.get('/api/ledger', (_req, res) => res.json(getLedger()))
app.get('/api/backup', (_req, res) => {
  if (databasePath === ':memory:') return res.status(400).json({ message: '内存数据库不支持下载备份' })
  db.exec('PRAGMA wal_checkpoint(FULL)')
  const date = new Date().toISOString().slice(0, 10)
  res.download(databasePath, `材仓管家-${date}.db`)
})
app.use('/api', (_req, res) => res.status(404).json({ message: '接口不存在' }))

app.use((error: { status?: number; message?: string; available?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  void next
  const status = Number(error.status) || 500
  if (status >= 500) console.error(error)
  res.status(status).json({ message: error.message || '服务器处理失败', available: error.available })
})

const dist = path.resolve(process.env.DIST_PATH || 'dist')
if (!fs.existsSync(dist)) throw new Error('未找到桌面界面资源，请先运行 npm run build')
app.use(express.static(dist))
app.use((req, res, next) => {
  if (req.method !== 'GET') return next()
  res.sendFile(path.join(dist, 'index.html'))
})

export const server = app.listen(port, host, () => {
  const address = server.address()
  const actualPort = address && typeof address === 'object' ? address.port : port
  console.log(`材仓管家桌面服务已启动（内部端口：${actualPort}）`)
  console.log(`数据文件：${databasePath}`)
})

function shutdown() {
  server.close(() => {
    db.close()
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

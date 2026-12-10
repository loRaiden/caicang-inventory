import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const testPath = path.resolve('data/warehouse.test.db')
for (const suffix of ['', '-wal', '-shm']) fs.rmSync(testPath + suffix, { force: true })
process.env.DB_PATH = testPath
process.env.SEED_DEMO = 'false'

const { db, newId } = await import('./db')
const service = await import('./service')

try {
  const material = service.createMaterial({
    sku: 'TEST-CABLE', name: '测试电缆', category: '测试材料', spec: '2.5mm²',
    baseUnit: '米', packageUnit: '件', unitsPerPackage: 100, retailPrice: 15, lowStock: 20,
  })
  assert.equal(material.stock, 0)

  const purchaseToken = newId()
  const purchase = service.createPurchase({
    materialId: material.id, packageQuantity: 2, totalPrice: 2000,
    supplier: '测试供应商', clientToken: purchaseToken,
  })
  assert.equal(purchase.baseQuantity, 200)
  assert.equal(purchase.unitCost, 10)
  assert.equal(service.getMaterials()[0].stock, 200)
  assert.equal(service.getMaterials()[0].averageCost, 10)

  const duplicatePurchase = service.createPurchase({
    materialId: material.id, packageQuantity: 2, totalPrice: 2000,
    supplier: '测试供应商', clientToken: purchaseToken,
  })
  assert.equal(duplicatePurchase.id, purchase.id)
  assert.equal(service.getPurchases().length, 1)
  assert.equal(service.getMaterials()[0].stock, 200)

  const saleToken = newId()
  const sale = service.createSale({
    materialId: material.id, quantity: 12.5, unitPrice: 15,
    customer: '测试客户', clientToken: saleToken,
  })
  assert.equal(sale.totalPrice, 187.5)
  assert.equal(sale.costPrice, 10)
  assert.equal(sale.costAmount, 125)
  assert.equal(sale.profit, 62.5)
  assert.equal(service.getMaterials()[0].stock, 187.5)

  service.createSale({ materialId: material.id, quantity: 12.5, unitPrice: 15, clientToken: saleToken })
  assert.equal(service.getSales().length, 1)
  assert.equal(service.getMaterials()[0].stock, 187.5)

  assert.throws(() => service.createSale({
    materialId: material.id, quantity: 1000, unitPrice: 15, clientToken: newId(),
  }), /库存不足/)
  assert.equal(service.getMaterials()[0].stock, 187.5)
  assert.equal(service.getSales().length, 1)

  service.createPurchase({
    materialId: material.id, packageQuantity: 1, totalPrice: 1200, clientToken: newId(),
  })
  const afterSecondPurchase = service.getMaterials()[0]
  assert.equal(afterSecondPurchase.stock, 287.5)
  assert.ok(Math.abs(afterSecondPurchase.averageCost - 10.695652) < 0.000001)

  service.updateMaterial(material.id, {
    sku: 'TEST-CABLE', name: '测试电缆', category: '测试材料', spec: '2.5mm²',
    baseUnit: '米', packageUnit: '件', unitsPerPackage: 100, retailPrice: 20, lowStock: 20,
  })
  assert.equal(service.getSales()[0].unitPrice, 15, '修改默认价格不能改变历史成交价')
  assert.equal(service.getSales()[0].costPrice, 10, '后续采购不能改变历史成本快照')

  const ledger = service.getLedger()
  assert.equal(ledger.length, 3)
  const stockFromLedger = ledger.reduce((sum, item) => sum + item.quantityDelta, 0)
  assert.equal(stockFromLedger, service.getMaterials()[0].stock)
  assert.equal(ledger[0].balanceAfter, 287.5)
  assert.equal(ledger[1].balanceAfter, 187.5)
  assert.equal(ledger[2].balanceAfter, 200)

  assert.throws(() => service.createMaterial({
    sku: 'test-cable', name: '重复编码', category: '测试', spec: '重复',
    baseUnit: '米', packageUnit: '件', unitsPerPackage: 1, retailPrice: 1, lowStock: 0,
  }), /材料编码已存在/)

  const editable = service.createMaterial({
    sku: 'EDIT-CABLE', name: '可修改电缆', category: '测试材料', spec: '4mm²',
    baseUnit: '米', packageUnit: '件', unitsPerPackage: 100, retailPrice: 20, lowStock: 0,
  })
  const editablePurchase = service.createPurchase({
    materialId: editable.id, packageQuantity: 2, totalPrice: 2000, clientToken: newId(),
  })
  const editableSale = service.createSale({
    materialId: editable.id, quantity: 20, unitPrice: 15, clientToken: newId(),
  })
  const updatedPurchase = service.updatePurchase(editablePurchase.id, {
    packageQuantity: 3, totalPrice: 3600, supplier: '修改后的供应商', note: '修改入库',
  })
  assert.equal(updatedPurchase.baseQuantity, 300)
  assert.equal(updatedPurchase.unitCost, 12)
  assert.equal(service.getMaterials().find(item => item.id === editable.id)?.stock, 280)
  assert.equal(service.getSales().find(item => item.id === editableSale.id)?.costPrice, 12)
  assert.equal(service.getSales().find(item => item.id === editableSale.id)?.profit, 60)

  const updatedSale = service.updateSale(editableSale.id, {
    quantity: 25, unitPrice: 18, customer: '修改后的客户', note: '修改销售',
  })
  assert.equal(updatedSale.totalPrice, 450)
  assert.equal(updatedSale.costAmount, 300)
  assert.equal(updatedSale.profit, 150)
  assert.equal(service.getMaterials().find(item => item.id === editable.id)?.stock, 275)

  service.deleteSale(editableSale.id)
  assert.equal(service.getMaterials().find(item => item.id === editable.id)?.stock, 300)
  service.deletePurchase(editablePurchase.id)
  assert.equal(service.getMaterials().find(item => item.id === editable.id)?.stock, 0)
  assert.equal(service.getLedger().filter(item => item.materialId === editable.id).length, 0)
  service.deleteMaterial(editable.id)
  assert.equal(service.getMaterials().some(item => item.id === editable.id), false)

  const cascade = service.createMaterial({
    sku: 'CASCADE-DELETE', name: '级联删除材料', category: '测试材料', spec: '测试',
    baseUnit: '个', packageUnit: '盒', unitsPerPackage: 10, retailPrice: 2, lowStock: 0,
  })
  service.createPurchase({ materialId: cascade.id, packageQuantity: 2, totalPrice: 20, clientToken: newId() })
  service.createSale({ materialId: cascade.id, quantity: 5, unitPrice: 2, clientToken: newId() })
  service.deleteMaterial(cascade.id)
  assert.equal((db.prepare('SELECT COUNT(*) count FROM purchases WHERE material_id=?').get(cascade.id) as { count: number }).count, 0)
  assert.equal((db.prepare('SELECT COUNT(*) count FROM sales WHERE material_id=?').get(cascade.id) as { count: number }).count, 0)
  assert.equal((db.prepare('SELECT COUNT(*) count FROM stock_ledger WHERE material_id=?').get(cascade.id) as { count: number }).count, 0)

  const guarded = service.createMaterial({
    sku: 'DELETE-GUARD', name: '删除保护材料', category: '测试材料', spec: '测试',
    baseUnit: '米', packageUnit: '件', unitsPerPackage: 100, retailPrice: 15, lowStock: 0,
  })
  const firstPurchase = service.createPurchase({
    materialId: guarded.id, packageQuantity: 1, totalPrice: 1000, clientToken: newId(),
  })
  service.createSale({ materialId: guarded.id, quantity: 80, unitPrice: 15, clientToken: newId() })
  service.createPurchase({ materialId: guarded.id, packageQuantity: 1, totalPrice: 1200, clientToken: newId() })
  assert.throws(() => service.deletePurchase(firstPurchase.id), /库存不足/)
  assert.equal(service.getMaterials().find(item => item.id === guarded.id)?.stock, 120)
  assert.equal(service.getPurchases().filter(item => item.materialId === guarded.id).length, 2)
  assert.equal(service.getLedger().filter(item => item.materialId === guarded.id).length, 3)
  service.deleteMaterial(guarded.id)

  console.log('✓ 采购数量与基础单位成本计算正确')
  console.log('✓ 销售数量、成本快照和毛利计算正确')
  console.log('✓ 库存不足被拒绝且未产生脏数据')
  console.log('✓ 重复提交保持幂等，未重复改变库存')
  console.log('✓ 移动加权平均成本计算正确')
  console.log('✓ 历史价格不受后续修改影响')
  console.log('✓ 库存流水与库存余额一致')
  console.log('✓ 修改采购和销售后库存、成本与毛利重算正确')
  console.log('✓ 删除单据后库存与流水保持一致')
  console.log('✓ 删除材料会清理全部关联数据')
  console.log('✓ 会导致历史库存不足的删除被完整回滚')
  console.log('全部核心业务测试通过')
} finally {
  db.close()
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(testPath + suffix, { force: true })
}

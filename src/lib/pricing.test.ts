import test from 'node:test'
import assert from 'node:assert/strict'
import { priceQuote, laborHoursPerUnit, materialCostPerUnit } from './pricing.ts'
import type { CostPiece, CostSettings } from './pricing.ts'

const settings: CostSettings = {
  studioName: 'Test Atelier',
  makerName: 'Maker',
  hourlyRateKrw: 35_000,
  overheadPct: 0.1,
  contingencyPct: 0.05,
  targetMarginPct: 0.45,
  minMarginPct: 0.18,
  commissionPct: 0.1,
  vatPct: 0.1,
  usdKrw: 1_380,
  focusHoursPerDay: 5,
}

const piece: CostPiece = {
  id: 'p1',
  slug: 'screen',
  name: 'Screen',
  nameEn: 'Screen',
  medium: 'nacre on pine',
  dimensions: '120 × 45 cm',
  editionSize: 8,
  materials: [
    { id: 'm1', name: 'Silver coin', origin: 'Seoul', unit: 'coin', qtyPerUnit: 12, unitCostKrw: 40_000 },
    { id: 'm2', name: 'Nacre sheet', origin: 'Geoje', unit: 'sheet', qtyPerUnit: 3, unitCostKrw: 20_000 },
  ],
  steps: [
    { id: 's1', name: 'Joinery', hoursPerUnit: 24, skillFactor: 1 },
    { id: 's2', name: 'Inlay', hoursPerUnit: 16, skillFactor: 1.5 },
  ],
  logisticsKrwPerCrate: 150_000,
  unitsPerCrate: 1,
  priceBandKrw: [3_000_000, 8_000_000],
  story: 'test',
  published: true,
}

const input = { piece, quantity: 1, urgency: 1, sizeFactor: 1, settings, today: '2026-12-11' }

test('hours and materials per unit follow the ledger', () => {
  assert.equal(laborHoursPerUnit(piece), 24 + 16 * 1.5)
  assert.equal(materialCostPerUnit(piece), 12 * 40_000 + 3 * 20_000)
})

test('cost includes waste-free materials, labour, overhead, freight and contingency', () => {
  const q = priceQuote(input)
  assert.equal(q.materialKrw, 540_000)
  assert.equal(q.laborKrw, 48 * 35_000)
  assert.equal(q.overheadKrw, Math.round((540_000 + 1_680_000) * 0.1))
  assert.equal(q.logisticsKrw, 150_000)
  assert.ok(q.costKrw > q.materialKrw + q.laborKrw)
  assert.equal(q.costKrw, q.materialKrw + q.laborKrw + q.overheadKrw + q.logisticsKrw + q.contingencyKrw)
})

test('floor is above cost and recommendation is above the floor at these settings', () => {
  const q = priceQuote(input)
  assert.ok(q.floorKrw > q.costKrw)
  assert.ok(q.suggestedKrw >= q.floorKrw)
  assert.ok(q.recommendedKrw > q.floorKrw)
  assert.ok(q.priceKrw % 10_000 === 0, 'suggested prices land on clean ten-thousand won steps')
})

test('a price below the floor blocks the quote', () => {
  const q = priceQuote({ ...input, priceOverrideKrw: 1_000_000 })
  const floor = q.checks.find((c) => c.id === 'floor')
  assert.equal(floor?.level, 'block')
  assert.ok(q.priceKrw < q.floorKrw)
})

test('effective hourly falls when the gallery takes a bigger cut', () => {
  const lean = priceQuote(input)
  const heavy = priceQuote({ ...input, settings: { ...settings, commissionPct: 0.3 } })
  assert.ok(heavy.effectiveHourlyKrw < lean.effectiveHourlyKrw)
})

test('urgency lifts the recommendation but not the floor', () => {
  const standard = priceQuote(input)
  const rush = priceQuote({ ...input, urgency: 1.35 })
  assert.equal(rush.floorKrw, standard.floorKrw)
  assert.ok(rush.suggestedKrw > standard.suggestedKrw)
})

test('qty two doubles hours, material and crates', () => {
  const q = priceQuote({ ...input, quantity: 2 })
  assert.equal(q.laborHours, 96)
  assert.equal(q.materialKrw, 1_080_000)
  assert.equal(q.logisticsKrw, 300_000)
})

test('a deadline the calendar cannot hold raises the deadline warning', () => {
  const tight = priceQuote({ ...input, deadline: '2026-12-20' })
  const check = tight.checks.find((c) => c.id === 'deadline')
  assert.equal(check?.level, 'warn')
  const roomy = priceQuote({ ...input, deadline: '2027-03-01' })
  assert.equal(roomy.checks.find((c) => c.id === 'deadline'), undefined)
})

test('an unpriced material is surfaced before the quote leaves', () => {
  const unpriced: CostPiece = {
    ...piece,
    materials: [...piece.materials, { id: 'm3', name: 'Lacquer', origin: '', unit: 'L', qtyPerUnit: 2, unitCostKrw: 0 }],
  }
  const q = priceQuote({ ...input, piece: unpriced })
  assert.equal(q.checks.find((c) => c.id === 'unknown_cost')?.level, 'warn')
})

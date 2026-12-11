import type { CostPiece, Inquiry, Order, Quote, Settings, StudioData } from './types'
import { priceQuote } from './pricing'
import { composeLetter } from './letters'
import { parseInquiry } from './extract'

/**
 * A sample studio, so the app is alive on first open.
 *
 * Every buyer, date and cost figure here is invented for the demo. The two
 * piece names and the studio belong to the maker this app was built for.
 */

export const SAMPLE_TODAY = '2026-12-11'

export const sampleSettings: Settings = {
  id: 'studio-1',
  studioName: "JoAnna's Miracle Space",
  makerName: 'Anna Cho',
  hourlyRateKrw: 60_000,
  overheadPct: 0.12,
  contingencyPct: 0.06,
  targetMarginPct: 0.48,
  minMarginPct: 0.2,
  commissionPct: 0.15,
  vatPct: 0.1,
  usdKrw: 1_380,
  focusHoursPerDay: 5,
  currencyDisplay: 'KRW',
  depositPct: 0.5,
  defaultLeadTimeDays: 30,
  benchTimeHoldDays: 14,
}

export const samplePieces: CostPiece[] = [
  {
    id: 'piece-primal-axis',
    slug: 'the-primal-axis',
    name: 'The Primal Axis',
    nameEn: 'Nacre folding screen',
    medium: 'Nacre, copper, silver, pine',
    dimensions: '120 × 45 cm',
    editionSize: 8,
    materials: [
      { id: 'm-coin', name: 'Silver coin, 1960s Korean mint', origin: 'Seoul, Korea', unit: 'coin', qtyPerUnit: 12, unitCostKrw: 45_000, note: 'Provenance card travels with the work' },
      { id: 'm-nacre', name: 'Nacre sheet, Haliotis', origin: 'Geoje, Korea', unit: 'sheet', qtyPerUnit: 3, unitCostKrw: 85_000 },
      { id: 'm-copper', name: 'Copper plate, 1.2 mm', origin: 'Iksan, Korea', unit: 'plate', qtyPerUnit: 1, unitCostKrw: 120_000 },
      { id: 'm-frame', name: 'Pine frame, hand-joined', origin: 'Inje, Korea', unit: 'frame', qtyPerUnit: 1, unitCostKrw: 180_000 },
      { id: 'm-lacquer', name: 'Ottchil lacquer', origin: 'Wonju, Korea', unit: 'L', qtyPerUnit: 2, unitCostKrw: 35_000 },
    ],
    steps: [
      { id: 's-join', name: 'Join and true the frame', hoursPerUnit: 18, skillFactor: 1 },
      { id: 's-etch', name: 'Etch the peninsula and trigrams', hoursPerUnit: 12, skillFactor: 1.2 },
      { id: 's-inlay', name: 'Cut and set the nacre', hoursPerUnit: 26, skillFactor: 1.4 },
      { id: 's-lacquer', name: 'Lacquer and cure', hoursPerUnit: 6, skillFactor: 1 },
      { id: 's-finish', name: 'Sign, number, finish', hoursPerUnit: 8, skillFactor: 1.2 },
    ],
    logisticsKrwPerCrate: 420_000,
    unitsPerCrate: 1,
    priceBandKrw: [9_000_000, 22_000_000],
    story:
      'A folding screen that holds the peninsula at its centre: the land drawn in etched copper, the sea in cut nacre, and a single silver coin at the axis. Built for the 2026 Loewe Craft Prize submission and reissued as a numbered edition of eight.',
    published: true,
  },
  {
    id: 'piece-thirty',
    slug: 'thirty-by-thirty',
    name: 'Thirty by Thirty',
    nameEn: 'Wall panel',
    medium: 'Nacre, copper, oak',
    dimensions: '30 × 30 cm',
    editionSize: 40,
    materials: [
      { id: 'm-coin', name: 'Silver coin, 1960s Korean mint', origin: 'Seoul, Korea', unit: 'coin', qtyPerUnit: 3, unitCostKrw: 45_000 },
      { id: 'm-nacre', name: 'Nacre sheet, Haliotis', origin: 'Geoje, Korea', unit: 'sheet', qtyPerUnit: 1, unitCostKrw: 85_000 },
      { id: 'm-copper', name: 'Copper plate, 1.2 mm', origin: 'Iksan, Korea', unit: 'plate', qtyPerUnit: 1, unitCostKrw: 60_000 },
      { id: 'm-frame', name: 'Oak frame', origin: 'Inje, Korea', unit: 'frame', qtyPerUnit: 1, unitCostKrw: 95_000 },
    ],
    steps: [
      { id: 's-join', name: 'Frame and backing', hoursPerUnit: 6, skillFactor: 1 },
      { id: 's-etch', name: 'Etch the plate', hoursPerUnit: 5, skillFactor: 1.2 },
      { id: 's-inlay', name: 'Set the nacre', hoursPerUnit: 11, skillFactor: 1.4 },
      { id: 's-finish', name: 'Lacquer, sign, number', hoursPerUnit: 4, skillFactor: 1.2 },
    ],
    logisticsKrwPerCrate: 90_000,
    unitsPerCrate: 2,
    priceBandKrw: [2_500_000, 5_000_000],
    story:
      'The same axis at the smallest size the work can hold: a 30 cm square of copper and nacre, one coin buried beneath the surface. Made to be carried by hand and given.',
    published: true,
  },
  {
    id: 'piece-threefold',
    slug: 'threefold',
    name: 'Threefold',
    nameEn: 'Table screen, three panels',
    medium: 'Nacre, copper, silver, pine',
    dimensions: '60 × 25 cm',
    editionSize: 20,
    materials: [
      { id: 'm-coin', name: 'Silver coin, 1960s Korean mint', origin: 'Seoul, Korea', unit: 'coin', qtyPerUnit: 6, unitCostKrw: 45_000 },
      { id: 'm-nacre', name: 'Nacre sheet, Haliotis', origin: 'Geoje, Korea', unit: 'sheet', qtyPerUnit: 1, unitCostKrw: 85_000 },
      { id: 'm-copper', name: 'Copper plate, 0.8 mm', origin: 'Iksan, Korea', unit: 'plate', qtyPerUnit: 1, unitCostKrw: 60_000 },
      { id: 'm-frame', name: 'Pine frame, three panels', origin: 'Inje, Korea', unit: 'frame', qtyPerUnit: 1, unitCostKrw: 120_000 },
      { id: 'm-lacquer', name: 'Ottchil lacquer', origin: 'Wonju, Korea', unit: 'L', qtyPerUnit: 1, unitCostKrw: 35_000 },
    ],
    steps: [
      { id: 's-join', name: 'Join the three panels', hoursPerUnit: 8, skillFactor: 1 },
      { id: 's-etch', name: 'Etch the plates', hoursPerUnit: 6, skillFactor: 1.2 },
      { id: 's-inlay', name: 'Set the nacre', hoursPerUnit: 12, skillFactor: 1.4 },
      { id: 's-lacquer', name: 'Lacquer and cure', hoursPerUnit: 3, skillFactor: 1 },
      { id: 's-finish', name: 'Sign, number, finish', hoursPerUnit: 4, skillFactor: 1.2 },
    ],
    logisticsKrwPerCrate: 210_000,
    unitsPerCrate: 2,
    priceBandKrw: [5_000_000, 11_000_000],
    story:
      'A screen for a desk or an altar: three panels that fold to the width of a hand, carrying the same copper, nacre and silver as the large works.',
    published: true,
  },
]

const dubaiText = `Dear JoAnna's Miracle Space,

I am Hana Al-Mansoori, curator at Noor Gallery in Dubai. We are opening a new wing in April and have been following your nacre screens since the Loewe submission.

We would like three large folding screens for the entrance lobby and the two private viewing rooms — the 120 × 45 cm work. Our budget for the commission is $45,000, and we would need them delivered to Dubai by March 20, 2027, with installation in the first week of April.

Could you include the provenance of the silver used in each piece? Our collectors will ask.

Warm regards,
Hana Al-Mansoori
Curator, Noor Gallery`

const seoulText = `안녕하세요, 조안나 작가님.
저희 교회 헌당식을 위해 탁상 병풍 2점을 제작하고 싶습니다. 예산은 2,000만원 정도 생각하고 있고, 2027년 2월 28일까지 납품받으면 합니다. 배송지는 서울입니다.
감사합니다.
서울 소망교회 김은혜 집사`

const tokyoText = `拝啓
東京の画廊「みなも」よりご連絡いたします。壁面パネルを2点、3月中に納品いただくことは可能でしょうか。予算は1,200,000円です。
よろしくお願いいたします。
みなも 田中`

const parisText = `Bonjour,

We met at the craft fair in September. I would like one table screen for a private client in Paris, delivered in February. Budget around €9,000.

Merci,
Camille Roux`

export function buildSampleStudio(today = SAMPLE_TODAY): StudioData {
  const settings = sampleSettings
  const pieces = samplePieces

  const inquiries: Inquiry[] = [
    {
      id: 'inq-dubai',
      buyerName: 'Hana Al-Mansoori',
      buyerOrg: 'Noor Gallery, Dubai',
      buyerEmail: 'hana@noorgallery.example',
      channel: 'email',
      receivedAt: '2026-12-10T09:12:00+09:00',
      rawText: dubaiText,
      status: 'new',
    },
    {
      id: 'inq-seoul',
      buyerName: '김은혜',
      buyerOrg: '서울 소망교회',
      buyerEmail: 'eunhye@example.kr',
      channel: 'email',
      receivedAt: '2026-12-11T07:40:00+09:00',
      rawText: seoulText,
      status: 'new',
    },
    {
      id: 'inq-tokyo',
      buyerName: '田中',
      buyerOrg: 'みなも, Tokyo',
      buyerEmail: 'tanaka@minamo.example',
      channel: 'email',
      receivedAt: '2026-12-09T18:05:00+09:00',
      rawText: tokyoText,
      status: 'read',
      brief: parseInquiry(tokyoText, today),
      pieceId: 'piece-thirty',
    },
    {
      id: 'inq-paris',
      buyerName: 'Camille Roux',
      buyerOrg: 'Atelier Roux, Paris',
      buyerEmail: 'camille@atelierroux.example',
      channel: 'instagram',
      receivedAt: '2026-11-27T15:22:00+09:00',
      rawText: parisText,
      status: 'quoted',
      brief: parseInquiry(parisText, today),
      pieceId: 'piece-threefold',
    },
  ]

  const parisBrief = inquiries[3].brief!
  const parisPiece = pieces[2]
  const parisPrice = priceQuote({
    piece: parisPiece,
    quantity: 1,
    urgency: 1,
    sizeFactor: 1,
    settings,
    today,
    deadline: '2027-02-10',
  })

  const parisQuote: Quote = {
    id: 'quote-paris-1',
    inquiryId: 'inq-paris',
    version: 1,
    createdAt: '2026-11-28T10:04:00+09:00',
    language: 'en',
    quantity: 1,
    urgency: 1,
    sizeFactor: 1,
    priceKrw: parisPrice.priceKrw,
    floorKrw: parisPrice.floorKrw,
    recommendedKrw: parisPrice.recommendedKrw,
    costKrw: parisPrice.costKrw,
    marginPct: parisPrice.marginPct,
    effectiveHourlyKrw: parisPrice.effectiveHourlyKrw,
    laborHours: parisPrice.laborHours,
    lines: parisPrice.lines,
    checks: parisPrice.checks,
    status: 'sent',
    letter: '',
    letterEdited: false,
    history: [
      { at: '2026-11-28T10:04:00+09:00', note: 'v1 drafted from the ledger' },
      { at: '2026-11-29T09:31:00+09:00', note: 'Sent to Atelier Roux' },
    ],
  }
  parisQuote.letter = composeLetter({
    lang: 'en',
    brief: parisBrief,
    piece: parisPiece,
    quote: parisQuote,
    settings,
    buyerName: inquiries[3].buyerName,
    buyerOrg: inquiries[3].buyerOrg,
  })

  const order: Order = {
    id: 'order-paris-1',
    inquiryId: 'inq-paris',
    quoteId: 'quote-paris-1',
    title: 'Threefold, three panels',
    buyerOrg: 'Atelier Roux, Paris',
    stage: 'making',
    depositKrw: Math.round(parisQuote.priceKrw * settings.depositPct),
    dueDate: '2027-02-10',
    steps: [
      { id: 'st-1', name: 'Join the three panels', hours: 8, done: true, doneAt: '2026-12-03' },
      { id: 'st-2', name: 'Etch the plates', hours: 7, done: true, doneAt: '2026-12-07' },
      { id: 'st-3', name: 'Set the nacre', hours: 17, done: false },
      { id: 'st-4', name: 'Lacquer and cure', hours: 3, done: false },
      { id: 'st-5', name: 'Sign, number, certificate', hours: 5, done: false },
      { id: 'st-6', name: 'Photograph and condition report', hours: 3, done: false },
      { id: 'st-7', name: 'Build and line the crate', hours: 6, done: false },
      { id: 'st-8', name: 'Customs paperwork and handover', hours: 3, done: false },
    ],
    docs: [
      { id: 'doc-1', name: 'Certificate of provenance', done: true },
      { id: 'doc-2', name: 'Commercial invoice', done: false },
      { id: 'doc-3', name: 'Packing list', done: false },
      { id: 'doc-4', name: 'Condition report', done: false },
    ],
  }

  return { settings, pieces, inquiries, quotes: [parisQuote], orders: [order] }
}

export const DEMO_RAW_TEXT = dubaiText

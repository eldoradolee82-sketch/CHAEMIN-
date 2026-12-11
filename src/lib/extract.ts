/**
 * Reading a buyer's message without a model.
 *
 * This is the offline half of the "Read" step: when Bedrock is connected the
 * server route in app/api/read-inquiry does the reading, and this parser is the
 * fallback that keeps the studio working (on a plane, before the AWS account is
 * connected, or when the model is unreachable). It is deliberately boring: a
 * few patterns, a currency table, and an honest confidence score.
 */

export type Lang = 'en' | 'ko' | 'ja' | 'zh' | 'ar'

export type Brief = {
  language: Lang
  pieceGuess: string
  quantity: number
  widthCm?: number
  heightCm?: number
  deadline?: string
  budgetKrw?: number
  budgetNote?: string
  destination?: string
  tone: 'formal' | 'warm' | 'direct'
  askSummary: string
  confidence: number
  extractedBy: 'bedrock' | 'rules'
}

const USD_KRW = 1_380
const AED_KRW = 368
const JPY_KRW = 9.4
const CNY_KRW = 190

const CITIES: Record<string, string> = {
  dubai: 'Dubai',
  'دبي': 'Dubai',
  '두바이': 'Dubai',
  tokyo: 'Tokyo',
  '東京': 'Tokyo',
  '도쿄': 'Tokyo',
  osaka: 'Osaka',
  '大阪': 'Osaka',
  seoul: 'Seoul',
  '서울': 'Seoul',
  busan: 'Busan',
  '부산': 'Busan',
  riyadh: 'Riyadh',
  'الرياض': 'Riyadh',
  paris: 'Paris',
  london: 'London',
  'new york': 'New York',
  singapore: 'Singapore',
  '싱가포르': 'Singapore',
  shanghai: 'Shanghai',
  '上海': 'Shanghai',
  '베이징': 'Beijing',
  beijing: 'Beijing',
}

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
}

const toIso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

export function detectLanguage(text: string): Lang {
  if (/[\u0600-\u06FF]/.test(text)) return 'ar'
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko'
  if (/[\u3040-\u30FF]/.test(text)) return 'ja'
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh'
  return 'en'
}

function parseDeadline(text: string, today: string): string | undefined {
  const year = Number(today.slice(0, 4))
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/)
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]))

  const en = text.match(
    /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(20\d{2}))?/i,
  )
  if (en) {
    const month = MONTHS[en[1].toLowerCase()]
    const day = Number(en[2])
    let y = en[3] ? Number(en[3]) : year
    if (!en[3] && toIso(y, month, day) < today) y += 1
    return toIso(y, month, day)
  }

  const dayFirst = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/i)
  if (dayFirst) {
    const month = MONTHS[dayFirst[2].toLowerCase()]
    const day = Number(dayFirst[1])
    let y = year
    if (toIso(y, month, day) < today) y += 1
    return toIso(y, month, day)
  }

  const ko = text.match(/(?:(\d{4})년\s*)?(\d{1,2})월\s*(\d{1,2})일/)
  if (ko) {
    const m = Number(ko[2])
    const d = Number(ko[3])
    let y = ko[1] ? Number(ko[1]) : year
    if (!ko[1] && toIso(y, m, d) < today) y += 1
    return toIso(y, m, d)
  }
  const koEnd = text.match(/(?:(\d{4})년\s*)?(\d{1,2})월\s*(?:말|중순|초)/)
  if (koEnd) {
    const m = Number(koEnd[2])
    let y = koEnd[1] ? Number(koEnd[1]) : year
    if (!koEnd[1] && toIso(y, m, 28) < today) y += 1
    return toIso(y, m, 28)
  }

  const ja = text.match(/(?:(\d{4})年)?(\d{1,2})月\s*(\d{1,2})日?/)
  if (ja) {
    const m = Number(ja[2])
    const d = Number(ja[3] ?? 15)
    let y = ja[1] ? Number(ja[1]) : year
    if (!ja[1] && toIso(y, m, d) < today) y += 1
    return toIso(y, m, d)
  }

  const zh = text.match(/(?:(\d{4})年)?(\d{1,2})月(?:(\d{1,2})[日号])?/)
  if (zh) {
    const m = Number(zh[2])
    const d = Number(zh[3] ?? 15)
    let y = zh[1] ? Number(zh[1]) : year
    if (!zh[1] && toIso(y, m, d) < today) y += 1
    return toIso(y, m, d)
  }

  const ar = text.match(/(\d{1,2})\s*(يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر)/)
  if (ar) {
    const order = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
    const m = order.indexOf(ar[2]) + 1 || 12
    const d = Number(ar[1])
    let y = year
    if (toIso(y, m, d) < today) y += 1
    return toIso(y, m, d)
  }

  return undefined
}

function parseQuantity(text: string): number {
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, single: 1, pair: 2 }
  const en = text.match(/(one|two|three|four|five|six|single|pair)\b(?=(?:\s+[a-z]+){0,2}\s+(?:pieces?|screens?|panels?|works?|sets?)\b)/i)
  if (en) return words[en[1].toLowerCase()] ?? 1
  const num = text.match(/(\d{1,2})\s*(?:pieces?|screens?|panels?|works?|sets?)\b/i)
  if (num) return Math.max(1, Number(num[1]))
  const ko = text.match(/(\d{1,2})\s*점/)
  if (ko) return Math.max(1, Number(ko[1]))
  const ja = text.match(/(\d{1,2})\s*点/)
  if (ja) return Math.max(1, Number(ja[1]))
  const ar = text.match(/(\d{1,2})\s*(?:قطعة|قطعتين)/)
  if (ar) return Math.max(1, Number(ar[1]))
  return 1
}

function parseBudgetKrw(text: string): { krw?: number; note?: string } {
  const num = (s: string) => Number(s.replace(/,/g, '')) || 0

  const direct = text.match(/(?:USD|US\$|\$)\s*([\d,.]+)/)
  if (direct) {
    const n = num(direct[1])
    if (n >= 100) return { krw: Math.round(n * USD_KRW), note: `$${n.toLocaleString('en-US')} read as the working budget` }
  }
  const aed = text.match(/([\d,.]+)\s*(?:AED|dirhams?)/i) ?? text.match(/(?:AED)\s*([\d,.]+)/i)
  if (aed) {
    const n = num(aed[1])
    if (n >= 100) return { krw: Math.round(n * AED_KRW), note: `AED ${n.toLocaleString('en-US')} read as the working budget` }
  }
  const yen = text.match(/(?:¥|￥|JPY)\s*([\d,.]+)/) ?? text.match(/([\d,.]+)\s*(?:円|JPY)/)
  if (yen) {
    const n = num(yen[1])
    if (n >= 10_000) return { krw: Math.round(n * JPY_KRW), note: `¥${n.toLocaleString('en-US')} read as the working budget` }
  }
  const wanYuan = text.match(/([\d,.]+)\s*万元/)
  if (wanYuan) {
    const n = num(wanYuan[1])
    return { krw: Math.round(n * 10_000 * CNY_KRW), note: `${wanYuan[1]}万元 read as the working budget` }
  }
  const yuan = text.match(/(?:CNY|RMB|¥)\s*([\d,.]+)/i) ?? text.match(/([\d,.]+)\s*元/)
  if (yuan) {
    const n = num(yuan[1])
    if (n >= 100) return { krw: Math.round(n * CNY_KRW), note: `${yuan[1]}元 read as the working budget` }
  }
  const wonMan = text.match(/([\d,.]+)\s*(억|만원|만)/)
  if (wonMan) {
    const n = num(wonMan[1])
    const mult = wonMan[2] === '억' ? 100_000_000 : 10_000
    return { krw: Math.round(n * mult), note: `${wonMan[1]}${wonMan[2]} read as the working budget` }
  }
  const wonPlain = text.match(/(?:₩|KRW)\s*([\d,.]+)/i) ?? text.match(/([\d,.]+)\s*원/)
  if (wonPlain && num(wonPlain[1]) >= 100_000) {
    return { krw: num(wonPlain[1]), note: `₩${num(wonPlain[1]).toLocaleString('en-US')} read as the working budget` }
  }
  return {}
}

function parseDestination(text: string): string | undefined {
  const lower = text.toLowerCase()
  const hit = Object.keys(CITIES).find((city) => lower.includes(city.toLowerCase()))
  if (hit) return CITIES[hit]
  const shipTo = text.match(/(?:ship(?:ped)? to|deliver(?:y)? to|installation in|납품처|배송지|発送先|运至|الشحن إلى)\s+([A-Za-z\uAC00-\uD7AF\u0600-\u06FF]{3,20})/i)
  return shipTo?.[1]
}

function parseDimensions(text: string): { widthCm?: number; heightCm?: number } {
  const m = text.match(/(\d{2,3})\s*(?:cm)?\s*[×xX*]\s*(\d{2,3})/)
  if (!m) return {}
  return { widthCm: Number(m[1]), heightCm: Number(m[2]) }
}

function parsePiece(text: string, widthCm?: number, heightCm?: number): string {
  const lower = text.toLowerCase()
  if (/table\s*screen|탁상|卓上|座屏/.test(text)) return 'Table screen, three panels'
  if (/screen|병풍|屏風|屏风|شاشة|folding/.test(lower)) return 'Nacre folding screen'
  if (/panel|판|パネル|板|لوحة/.test(text) || (widthCm && heightCm && widthCm <= 60)) return 'Wall panel'
  return 'Commissioned work'
}

export function parseInquiry(rawText: string, today = new Date().toISOString().slice(0, 10)): Brief {
  const text = rawText.replace(/\r/g, '')
  const language = detectLanguage(text)
  const { widthCm, heightCm } = parseDimensions(text)
  const deadline = parseDeadline(text, today)
  const { krw: budgetKrw, note: budgetNote } = parseBudgetKrw(text)
  const destination = parseDestination(text)
  const quantity = parseQuantity(text)
  const pieceGuess = parsePiece(text, widthCm, heightCm)

  const found = [quantity > 1, widthCm, deadline, budgetKrw, destination].filter(Boolean).length
  const confidence = Math.min(0.92, 0.35 + found * 0.12 + (pieceGuess !== 'Commissioned work' ? 0.08 : 0))

  const buyerLine = text
    .split(/\n/)
    .map((line) => line.trim())
    .find((line) => /dear|안녕하세요|拝啓|您好|السيد|السيدة|حضرت/i.test(line))

  const tone: Brief['tone'] = /dear|안녕하세요|拝啓|敬具|您好|مع تحياتي|حضرتك/i.test(text)
    ? 'formal'
    : /love|excited|would be thrilled|기대|楽しみ/i.test(text)
      ? 'warm'
      : 'direct'

  const bits: string[] = [pieceGuess]
  if (widthCm && heightCm) bits.push(`${widthCm} × ${heightCm} cm`)
  if (quantity > 1) bits.push(`${quantity} pieces`)
  if (destination) bits.push(`for ${destination}`)
  if (deadline) bits.push(`by ${deadline}`)
  const askSummary = bits.join(' · ')

  return {
    language,
    pieceGuess,
    quantity,
    widthCm,
    heightCm,
    deadline,
    budgetKrw,
    budgetNote,
    destination,
    tone,
    askSummary,
    confidence: Math.round(confidence * 100) / 100,
    extractedBy: 'rules',
  }
}

/** Maps a read brief onto the closest catalog piece, when the studio has one. */
export function matchPiece<T extends { id: string; name: string; nameEn: string; dimensions: string }>(
  brief: Brief,
  pieces: T[],
): T | undefined {
  const guess = brief.pieceGuess.toLowerCase()
  const byName = pieces.find(
    (p) => p.nameEn.toLowerCase().includes(guess) || guess.includes(p.nameEn.toLowerCase()),
  )
  if (byName) return byName
  if (brief.widthCm && brief.heightCm) {
    const ratio = brief.widthCm / brief.heightCm
    return pieces
      .map((p) => {
        const m = p.dimensions.match(/(\d{2,3})\s*[×xX]\s*(\d{2,3})/)
        if (!m) return { p, d: 99 }
        return { p, d: Math.abs(Number(m[1]) / Number(m[2]) - ratio) }
      })
      .sort((a, b) => a.d - b.d)[0]?.p
  }
  return undefined
}

export const BUYER_LANGUAGES: { code: Lang; label: string; native: string; rtl?: boolean }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ar', label: 'Arabic', native: 'العربية', rtl: true },
  { code: 'ja', label: 'Japanese', native: '日本語' },
  { code: 'zh', label: 'Chinese', native: '中文' },
  { code: 'ko', label: 'Korean', native: '한국어' },
]

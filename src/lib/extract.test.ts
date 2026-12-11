import test from 'node:test'
import assert from 'node:assert/strict'
import { parseInquiry, detectLanguage, matchPiece } from './extract.ts'

const today = '2026-12-11'

const dubai = `Dear JoAnna's Miracle Space,

I am Hana Al-Mansoori, curator at Noor Gallery in Dubai. We are opening a new wing in April and would like one large nacre folding screen for the entrance lobby — around 120 x 45 cm.

Our budget for this commission is $18,000, and we would need it delivered to Dubai by March 20, 2027. Could you also include the provenance of the silver coins in the piece?

Warm regards,
Hana`

const seoul = `안녕하세요, 조안나 작가님.
저희 교회 헌당식을 위해 탁상 병풍 2점을 제작하고 싶습니다. 예산은 2,000만원 정도 생각하고 있고, 2027년 2월 28일까지 납품받으면 합니다. 배송지는 서울입니다.
감사합니다.`

const tokyo = `拝啓
東京の画廊よりご連絡いたします。壁面パネルを1点、3月中に納品いただくことは可能でしょうか。予算は600,000円です。
よろしくお願いいたします。`

const shanghai = `您好，我们想订制一件壁面作品，尺寸60×60，预算12万元，希望上海到货。`

test('detects the script family of the message', () => {
  assert.equal(detectLanguage(dubai), 'en')
  assert.equal(detectLanguage(seoul), 'ko')
  assert.equal(detectLanguage(tokyo), 'ja')
  assert.equal(detectLanguage(shanghai), 'zh')
  assert.equal(detectLanguage('مرحبا بكم في دبي'), 'ar')
})

test('reads the Dubai gallery email', () => {
  const b = parseInquiry(dubai, today)
  assert.equal(b.pieceGuess, 'Nacre folding screen')
  assert.equal(b.quantity, 1)
  assert.equal(b.widthCm, 120)
  assert.equal(b.heightCm, 45)
  assert.equal(b.deadline, '2027-03-20')
  assert.equal(b.budgetKrw, 18_000 * 1_380)
  assert.equal(b.destination, 'Dubai')
  assert.equal(b.tone, 'formal')
  assert.ok(b.confidence >= 0.7)
  assert.equal(b.extractedBy, 'rules')
})

test('reads the Korean church inquiry with its 만원 budget', () => {
  const b = parseInquiry(seoul, today)
  assert.equal(b.pieceGuess, 'Table screen, three panels')
  assert.equal(b.quantity, 2)
  assert.equal(b.budgetKrw, 20_000_000)
  assert.equal(b.deadline, '2027-02-28')
  assert.equal(b.destination, 'Seoul')
})

test('reads Japanese month-only deadlines as mid month', () => {
  const b = parseInquiry(tokyo, today)
  assert.equal(b.deadline, '2027-03-15')
  assert.equal(b.budgetKrw, Math.round(600_000 * 9.4))
})

test('reads a Chinese budget in 万元', () => {
  const b = parseInquiry(shanghai, today)
  assert.equal(b.budgetKrw, 12 * 10_000 * 190)
  assert.equal(b.destination, 'Shanghai')
  assert.equal(b.widthCm, 60)
})

test('a past date rolls to the next year rather than the last one', () => {
  const b = parseInquiry('Could we have it by March 20?', today)
  assert.equal(b.deadline, '2027-03-20')
})

test('matches a brief to the closest catalog piece by name', () => {
  const pieces = [
    { id: 'a', name: '대형 병풍', nameEn: 'Nacre folding screen', dimensions: '120 × 45 cm' },
    { id: 'b', name: '판넬', nameEn: 'Wall panel', dimensions: '30 × 30 cm' },
  ]
  assert.equal(matchPiece(parseInquiry(dubai, today), pieces)?.id, 'a')
})

test('confidence is honest about a message with almost nothing in it', () => {
  const b = parseInquiry('Hello, I like your work. How much?', today)
  assert.ok(b.confidence < 0.6)
  assert.equal(b.quantity, 1)
})

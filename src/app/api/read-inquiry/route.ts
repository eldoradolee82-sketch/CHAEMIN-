import { NextResponse } from 'next/server'
import { createAmazonBedrock } from '@ai-sdk/amazon-bedrock'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { generateText } from 'ai'

export const runtime = 'nodejs'
export const maxDuration = 30

/**
 * Reading a buyer's message.
 *
 * Amplify Gen 3 has no function runtime, so the model is reached from this
 * server route through the platform's `bedrock` integration: the deployment's
 * session policy allows the call and no key is ever in the browser. With the
 * integration absent (the demo, a laptop) the route answers 503 and the client
 * falls back to lib/extract.ts, which is why the app still works offline.
 */

const LANGUAGES = new Set(['en', 'ko', 'ja', 'zh', 'ar'])

const hits = new Map<string, { count: number; reset: number }>()
function limited(ip: string): boolean {
  const now = Date.now()
  const entry = hits.get(ip)
  if (!entry || entry.reset < now) {
    hits.set(ip, { count: 1, reset: now + 60_000 })
    return false
  }
  entry.count += 1
  return entry.count > 12
}

function model() {
  const region = process.env.BEDROCK_REGION
  const id = process.env.BEDROCK_MODEL_ID ?? process.env.AI_MODEL_ID
  if (!region || !id) return null
  const bedrock = createAmazonBedrock({
    region,
    credentialProvider: fromNodeProviderChain(),
  })
  return bedrock(id)
}

const INSTRUCTIONS = `You read enquiries sent to a one-person craft studio and turn them into a brief.
Return ONLY a JSON object, no prose and no markdown fence, with these keys:
language (one of en, ko, ja, zh, ar), pieceGuess (short English description), quantity (integer >= 1),
widthCm (number or null), heightCm (number or null), deadline (YYYY-MM-DD or null), budgetKrw (integer in Korean won or null),
budgetNote (short string or null), destination (city or null), tone (formal | warm | direct),
askSummary (one line, English, max 120 chars), confidence (0 to 1).
Convert any budget to Korean won at USD 1 = 1380 KRW, AED 1 = 368 KRW, JPY 1 = 9.4 KRW, CNY 1 = 190 KRW.
Never invent a number that is not in the message: use null instead. Today is ${new Date().toISOString().slice(0, 10)}; a date without a year means the next occurrence.`

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
  if (limited(ip)) {
    return NextResponse.json({ ok: false, code: 'rate_limited', message: 'Too many reads in a minute.' }, { status: 429 })
  }

  let body: { text?: string; pieces?: string[] }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return NextResponse.json({ ok: false, code: 'bad_request', message: 'Expected JSON.' }, { status: 400 })
  }

  const text = (body.text ?? '').slice(0, 4_000)
  if (!text.trim()) {
    return NextResponse.json({ ok: false, code: 'empty', message: 'There is no message to read.' }, { status: 400 })
  }

  const m = model()
  if (!m) {
    return NextResponse.json(
      { ok: false, code: 'ai_not_configured', message: 'Bedrock is not connected in this environment.' },
      { status: 503 },
    )
  }

  try {
    const { text: answer } = await generateText({
      model: m,
      instructions: INSTRUCTIONS,
      prompt: `Catalog pieces: ${(body.pieces ?? []).join(', ') || 'none recorded'}.\n\nEnquiry:\n"""\n${text}\n"""`,
      temperature: 0.1,
      maxOutputTokens: 600,
    })

    const start = answer.indexOf('{')
    const end = answer.lastIndexOf('}')
    if (start < 0 || end <= start) throw new Error('The model did not return JSON.')
    const raw = JSON.parse(answer.slice(start, end + 1)) as Record<string, unknown>

    const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
    const deadline = str(raw.deadline)
    const language = str(raw.language) ?? 'en'

    const brief = {
      language: LANGUAGES.has(language) ? language : 'en',
      pieceGuess: str(raw.pieceGuess) ?? 'Commissioned work',
      quantity: Math.max(1, Math.round(num(raw.quantity) ?? 1)),
      widthCm: num(raw.widthCm),
      heightCm: num(raw.heightCm),
      deadline: deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline : undefined,
      budgetKrw: num(raw.budgetKrw),
      budgetNote: str(raw.budgetNote),
      destination: str(raw.destination),
      tone: (['formal', 'warm', 'direct'] as const).includes(str(raw.tone) as never) ? str(raw.tone) : 'formal',
      askSummary: str(raw.askSummary) ?? '',
      confidence: Math.min(1, Math.max(0, num(raw.confidence) ?? 0.6)),
      extractedBy: 'bedrock' as const,
    }

    return NextResponse.json({ ok: true, brief })
  } catch (e) {
    return NextResponse.json(
      { ok: false, code: 'ai_error', message: e instanceof Error ? e.message : 'The model call failed.' },
      { status: 502 },
    )
  }
}

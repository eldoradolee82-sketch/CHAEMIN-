import { NextResponse } from 'next/server'
import { createAmazonBedrock } from '@ai-sdk/amazon-bedrock'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { generateText } from 'ai'

export const runtime = 'nodejs'
export const maxDuration = 30

/**
 * Writing the letter.
 *
 * The model is allowed to change the voice, never the numbers: the prompt is
 * handed a finished draft and told to keep every figure. The client checks the
 * draft is still the one its quote produced before it replaces it, so a stale
 * or invented figure cannot reach a buyer.
 */

const NAMES: Record<string, string> = {
  en: 'English',
  ko: 'Korean (존댓말, polite business Korean)',
  ja: 'Japanese (business keigo)',
  zh: 'Simplified Chinese',
  ar: 'Modern Standard Arabic',
}

const hits = new Map<string, { count: number; reset: number }>()
function limited(ip: string): boolean {
  const now = Date.now()
  const entry = hits.get(ip)
  if (!entry || entry.reset < now) {
    hits.set(ip, { count: 1, reset: now + 60_000 })
    return false
  }
  entry.count += 1
  return entry.count > 8
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
  if (limited(ip)) {
    return NextResponse.json({ ok: false, code: 'rate_limited', message: 'Too many letters in a minute.' }, { status: 429 })
  }

  let body: { lang?: string; draft?: string; buyerName?: string; buyerOrg?: string; settings?: { makerName?: string; studioName?: string } }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return NextResponse.json({ ok: false, code: 'bad_request', message: 'Expected JSON.' }, { status: 400 })
  }

  const lang = body.lang ?? 'en'
  const draft = (body.draft ?? '').slice(0, 4_000)
  if (!draft.trim() || !NAMES[lang]) {
    return NextResponse.json({ ok: false, code: 'bad_request', message: 'A draft and a supported language are required.' }, { status: 400 })
  }

  const region = process.env.BEDROCK_REGION
  const id = process.env.BEDROCK_MODEL_ID ?? process.env.AI_MODEL_ID
  if (!region || !id) {
    return NextResponse.json(
      { ok: false, code: 'ai_not_configured', message: 'Bedrock is not connected in this environment.' },
      { status: 503 },
    )
  }

  try {
    const bedrock = createAmazonBedrock({ region, credentialProvider: fromNodeProviderChain() })
    const { text } = await generateText({
      model: bedrock(id),
      instructions: `You are the studio manager for a one-person craft atelier. Rewrite the draft letter in ${NAMES[lang]}.
Rules: keep every number exactly as it appears in the draft (prices, deposits, working days, edition size, dimensions); never add a fact, discount, date or promise that is not in the draft; address the buyer by the name given; keep it under 220 words; plain text with line breaks, no markdown, no subject line.`,
      prompt: `Buyer: ${body.buyerName ?? ''} — ${body.buyerOrg ?? ''}\nMaker: ${body.settings?.makerName ?? ''}, ${body.settings?.studioName ?? ''}\n\nDraft:\n${draft}`,
      temperature: 0.4,
      maxOutputTokens: 900,
    })
    return NextResponse.json({ ok: true, text: text.trim() })
  } catch (e) {
    return NextResponse.json(
      { ok: false, code: 'ai_error', message: e instanceof Error ? e.message : 'The model call failed.' },
      { status: 502 },
    )
  }
}

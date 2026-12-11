import type { Brief, CostPiece, Lang, Quote, Settings } from './types'

/**
 * The letter. Structured facts in, a buyer-facing proposal out.
 *
 * With Bedrock connected, the server route rewrites this draft in the buyer's
 * own register. Without it, these templates carry the studio: they only ever
 * state numbers that came from the ledger, which is why a template letter can
 * be sent without reading it twice.
 */

const currencyFor: Record<Lang, 'KRW' | 'USD' | 'AED' | 'JPY' | 'CNY'> = {
  en: 'USD',
  ar: 'AED',
  ja: 'JPY',
  zh: 'CNY',
  ko: 'KRW',
}

const rate: Record<'KRW' | 'USD' | 'AED' | 'JPY' | 'CNY', number> = {
  KRW: 1,
  USD: 1_380,
  AED: 368,
  JPY: 9.4,
  CNY: 190,
}

export function money(valueKrw: number, lang: Lang): string {
  const currency = currencyFor[lang]
  const value = Math.round(valueKrw / rate[currency])
  const formatted = value.toLocaleString('en-US')
  switch (currency) {
    case 'KRW':
      return `₩${formatted}`
    case 'USD':
      return `$${formatted}`
    case 'AED':
      return `AED ${formatted}`
    case 'JPY':
      return `¥${formatted}`
    case 'CNY':
      return `CNY ${formatted}`
  }
}

const leadTime = (quote: Quote) => Math.max(5, Math.ceil(quote.laborHours / 5))

function provenanceLine(piece: CostPiece): string {
  const coins = piece.materials.find((m) => /coin|silver/i.test(m.name))
  const nacre = piece.materials.find((m) => /nacre|shell/i.test(m.name))
  const parts: string[] = []
  if (coins) {
    parts.push(
      `${coins.qtyPerUnit} silver coins struck at the Korean mint in Seoul in the 1960s`,
    )
  }
  if (nacre) parts.push(`nacre cut from Geoje shell`)
  return parts.join(' and ')
}

export function composeLetter(args: {
  lang: Lang
  brief: Brief
  piece: CostPiece
  quote: Quote
  settings: Settings
  buyerName: string
  buyerOrg: string
}): string {
  const { lang, piece, quote, settings, buyerName, buyerOrg } = args
  const price = money(quote.priceKrw, lang)
  const deposit = money(Math.round((quote.priceKrw * settings.depositPct) / 1000) * 1000, lang)
  const lead = leadTime(quote)
  const provenance = lang === 'en' ? provenanceLine(piece) : ''
  const pieces = quote.quantity > 1 ? `${quote.quantity} pieces` : 'one piece'

  if (lang === 'ko') {
    return `안녕하세요, ${buyerName}님.

${buyerOrg}에서 보내주신 문의 감사합니다. ${piece.name}(${piece.dimensions}) ${quote.quantity > 1 ? `${quote.quantity}점` : '1점'}을(를) ${piece.editionSize}점 한정 에디션으로 제작하겠습니다.

이 작품은 소나무 틀을 손으로 짜고, 동판에 한반도와 건곤감리를 새긴 뒤, 거제 자개를 잘라 넣어 완성합니다. 작품의 은화 출처는 요청하신 대로 작품과 함께 가는 보증서에 기록하며, 에디션 번호와 서명을 넣습니다.${provenance ? ` 이번 작품에는 ${provenance}가 들어갑니다.` : ''}

가격은 ${price}이며 부가세는 별도입니다. 계약금 ${deposit}으로 제작을 시작하고, 잔금은 포장 전에 정산합니다. 제작 기간은 약 ${lead}작업일이며, 이 일정으로 ${quote.quantity > 1 ? '납품' : '납품'}일에 맞출 수 있습니다. 견적은 ${settings.benchTimeHoldDays}일간 유효합니다.

작업실에서 기다리겠습니다.

${settings.makerName}
${settings.studioName}, 서울`
  }

  if (lang === 'ja') {
    return `${buyerName} 様

${buyerOrg}よりお問い合わせいただき、ありがとうございます。${piece.name}（${piece.dimensions}）を${piece.editionSize}点限定のエディションとして${quote.quantity > 1 ? `${quote.quantity}点` : '1点'}制作いたします。

松の框を手作業で組み、銅板に半島と乾坤坎離を彫り、巨済の螺鈿を切り嵌めて仕上げます。銀貨の来歴は、ご希望どおり作品に添える証明書に記録し、エディション番号と署名を入れます。${provenance ? `本作には${provenance}を用います。` : ''}

価格は${price}（税別）です。${deposit}のご入金で制作を開始し、残金は梱包前にお願いしております。制作期間は約${lead}営業日で、ご指定の納品期日に間に合います。お見積もりは${settings.benchTimeHoldDays}日間有効です。

心よりお待ちしております。

${settings.makerName}
${settings.studioName}（ソウル）`
  }

  if (lang === 'zh') {
    return `${buyerName} 您好：

感谢${buyerOrg}的来函。${piece.name}（${piece.dimensions}）将以 ${piece.editionSize} 件限量版制作${quote.quantity > 1 ? `${quote.quantity}件` : '一件'}。

作品以手工榫接松木框，在铜板上蚀刻半岛与乾坤坎離，再嵌以巨济鲍贝螺钿。银币的来源将按您的要求写入随作品附上的证书，并标注版数与签名。${provenance ? `本件作品使用${provenance}。` : ''}

价格为 ${price}（不含税）。支付 ${deposit} 定金后开始制作，余款于装箱前结清。制作周期约 ${lead} 个工作日，可赶上您指定的到货日期。报价有效期 ${settings.benchTimeHoldDays} 天。

期待与您合作。

${settings.makerName}
${settings.studioName}，首尔`
  }

  if (lang === 'ar') {
    return `${buyerName} المحترم،

شكرًا لتواصلكم من ${buyerOrg}. يسعدني تنفيذ ${piece.name} (${piece.dimensions})${quote.quantity > 1 ? ` بعدد ${quote.quantity} قطع` : ''} ضمن إصدار محدود من ${piece.editionSize} قطعة.

يُبنى العمل بإطار من خشب الصنوبر مُجمَّع يدويًا، وصفيحة نحاسية محفورة بشبه الجزيرة والخطوط الأربعة، ثم صدف مقطوع من أصداف كوجي. تُوثَّق مصادر العملة الفضية في شهادة ترافق العمل، كما طلبتم، مع رقم الإصدار والتوقيع.${provenance ? ` يستخدم هذا العمل ${provenance}.` : ''}

السعر ${price} غير شامل الضريبة. يبدأ التنفيذ بدفعة ${deposit}، ويُسدَّد الباقي قبل التغليف. مدة التنفيذ نحو ${lead} يوم عمل، بما يلائم موعد التسليم المطلوب. العرض صالح لمدة ${settings.benchTimeHoldDays} يومًا.

مع خالص التقدير،
${settings.makerName}
${settings.studioName}، سيول`
  }

  return `Dear ${buyerName},

Thank you for writing from ${buyerOrg}. I would be glad to make ${piece.name.toLowerCase()} (${piece.dimensions}) — ${pieces} from an edition of ${piece.editionSize}.

The work is built the way the original is: a pine frame joined by hand, a copper plate etched with the peninsula and the four trigrams, and nacre cut from Geoje shell and set around the silver. The provenance of the silver travels with the piece, as you asked, on a certificate signed and numbered in this edition.${provenance ? ` This piece uses ${provenance}.` : ''}

The price is ${price}, VAT excluded, delivered crated to your door. A deposit of ${deposit} confirms the commission and the balance is due before crating. Making takes about ${lead} working days at the bench, which meets your date. I can hold the bench time for ${settings.benchTimeHoldDays} days.

I would be glad to make this for you.

Warm regards,
${settings.makerName}
${settings.studioName}, Seoul`
}

export function composeSubject(lang: Lang, piece: CostPiece, buyerOrg: string): string {
  switch (lang) {
    case 'ko':
      return `${buyerOrg} 문의에 대한 견적 — ${piece.name}`
    case 'ja':
      return `${buyerOrg} お問い合わせのお見積もり — ${piece.name}`
    case 'zh':
      return `${buyerOrg} 报价 — ${piece.name}`
    case 'ar':
      return `عرض سعر لـ ${buyerOrg} — ${piece.name}`
    default:
      return `A quote for ${buyerOrg} — ${piece.name}`
  }
}

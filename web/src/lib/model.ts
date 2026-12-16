/* ==========================================================================
   数据模型：从旧版 app/src/main/assets/index.html 原样移植（只加类型，不改逻辑）
   题库按 年级 → 单元 → 词条 独立存放，字词 / 注释 两套互不相干
   ========================================================================== */

export const GRADES = ['七上', '七下', '八上', '八下', '九上', '九下'] as const
export type Grade = (typeof GRADES)[number]

export type Mode = 'word' | 'note'

/** 一个词条：w=词或题干，h=注释答案（字词模式恒为空），s=是否已勾选 */
export type Item = { w: string; h: string; s: boolean }

/** 一个默写单元，如 K1 */
export type Unit = { id: string; tag: string; items: Item[] }

/** 记录里的一条 */
export type HistItem = { w: string; h: string; u: string }

/** 一次默写记录 */
export type Rec = {
  id: string
  ts: number
  mode: Mode
  grade: string
  tags: string[]
  items: HistItem[]
}

export type Bank = { word: Record<string, Unit[]>; note: Record<string, Unit[]> }

export type VoicePref = 'auto' | 'native' | 'online'

export type State = {
  grade: Grade
  mode: Mode
  rep: number
  rate: number
  voicePref: VoicePref
  bank: Bank
  hist: Rec[]
}

export const RATES = [0.7, 0.8, 1, 1.2, 1.4] as const

export function blank(): State {
  const d: State = {
    grade: '九上',
    mode: 'word',
    rep: 2,
    rate: 1,
    voicePref: 'auto',
    bank: { word: {}, note: {} },
    hist: [],
  }
  GRADES.forEach((g) => {
    d.bank.word[g] = []
    d.bank.note[g] = []
  })
  return d
}

const isGrade = (v: unknown): v is Grade => GRADES.indexOf(v as Grade) >= 0

export function normalize(input: unknown): State {
  const b = blank()
  const d = input as Partial<State> & { bank?: Partial<Bank> }
  if (!d || typeof d !== 'object') return b

  if (isGrade(d.grade)) b.grade = d.grade
  b.mode = d.mode === 'note' ? 'note' : 'word'
  b.rep = Math.max(1, Math.min(5, Number(d.rep) || 2))
  b.rate = (RATES as readonly number[]).indexOf(Number(d.rate)) >= 0 ? Number(d.rate) : 1
  b.voicePref = (['auto', 'native', 'online'] as const).indexOf(d.voicePref as VoicePref) >= 0
    ? (d.voicePref as VoicePref)
    : 'auto'

  ;(['word', 'note'] as Mode[]).forEach((m) => {
    const src = (d.bank || {})[m] || {}
    GRADES.forEach((g) => {
      const arr = Array.isArray((src as Record<string, Unit[]>)[g])
        ? (src as Record<string, Unit[]>)[g]
        : []
      b.bank[m][g] = arr.map((u) => {
        const items: Item[] = Array.isArray(u?.items)
          ? u.items
              .filter((it) => it && typeof it.w === 'string' && it.w)
              .map((it) => ({
                w: String(it.w).slice(0, 80),
                h: String(it.h == null ? '' : it.h).slice(0, 400),
                s: !!it.s,
              }))
          : []
        return {
          id: String(u?.id || 'u' + Math.random().toString(36).slice(2)),
          tag: String(u?.tag || 'K?').slice(0, 20),
          items,
        }
      })
    })
  })

  if (Array.isArray(d.hist)) {
    b.hist = (d.hist as Rec[]).slice(0, 200).filter((h) => h && Array.isArray(h.items))
  }
  return b
}

/* ------------------------------ 录入解析 ------------------------------ */
/** 字词：逗号（中英文）/ 顿号 / 分号 / 换行分隔；自动去序号、去重、截掉误写的冒号后半段 */
export function parseWords(text: string): string[] {
  const arr = String(text || '').split(/[,，、;；\n\r]+/)
  const out: string[] = []
  for (let i = 0; i < arr.length; i++) {
    let w = arr[i]
      .replace(/^[\s\u3000]*[\(（]?\d+[\.\)、）][\s\u3000]*/, '')
      .replace(/[\s\u3000]+/g, '')
    const k = w.search(/[：:]/)
    if (k >= 0) w = w.slice(0, k)
    if (w && w.length <= 80 && out.indexOf(w) < 0) out.push(w)
  }
  return out
}

/** 注释：条目 = 冒号前(题干)：冒号后(答案)；逗号/换行分多条，按第一个冒号切 */
export function parseNotes(text: string): { w: string; h: string }[] {
  const arr = String(text || '').split(/[,，;；\n\r]+/)
  const out: { w: string; h: string }[] = []
  for (let i = 0; i < arr.length; i++) {
    const seg = String(arr[i]).trim()
    if (!seg) continue
    const k = seg.search(/[：:]/)
    if (k < 0) continue
    const a = seg.slice(0, k).replace(/[\s\u3000]+/g, '')
    const bb = seg.slice(k + 1).trim()
    if (!a || a.length > 80) continue
    let dup = false
    for (let j = 0; j < out.length; j++) if (out[j].w === a) dup = true
    if (!dup) out.push({ w: a, h: bb.slice(0, 400) })
  }
  return out
}

/** 未识别出格式的条数（用于提示“忽略无冒号 N 条”） */
export function countSegments(text: string): number {
  return String(text || '')
    .split(/[,，;；\n\r]+/)
    .filter((x) => x.trim()).length
}

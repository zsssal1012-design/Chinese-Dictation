/* ==========================================================================
   语文默写 · Liquid Glass 版
   界面全部由已安装的官方组件绘制（@/components/liquid-glass/**），
   业务逻辑沿用旧版 app/src/main/assets/index.html，未做功能删减。
   ========================================================================== */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

/* ---- 官方组件：按 skill 规定，index 只导出它自己的那几个 ---- */
import {
  GlassActionButton,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassCard,
  GlassTabs,
} from '@/components/liquid-glass'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import {
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverDescription,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'

/* ---- 自有逻辑 ---- */
import {
  GRADES,
  RATES,
  blank,
  countSegments,
  normalize,
  parseNotes,
  parseWords,
  type Grade,
  type Mode,
  type Rec,
  type State,
  type Unit,
} from '@/lib/model'
import { LS_KEY, bridge, nativeTtsOk } from '@/lib/native'
import { useSpeech } from '@/lib/speech'

/* ==========================================================================
   图标：任何内联 SVG 都可以（skill: The kit ships no icons）
   ========================================================================== */
type SvgProps = React.SVGProps<SVGSVGElement>
function Ic({ children, ...rest }: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" {...rest}>
      {children}
    </svg>
  )
}
const IconHistory = (p: SvgProps) => <Ic {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></Ic>
const IconBackup = (p: SvgProps) => <Ic {...p}><path d="M12 3v11" /><path d="m7.5 9.5 4.5 4.5 4.5-4.5" /><path d="M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17" /></Ic>
const IconImport = (p: SvgProps) => <Ic {...p}><path d="M12 17V6" /><path d="m7.5 10.5 4.5-4.5 4.5 4.5" /><path d="M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17" /></Ic>
const IconPlus = (p: SvgProps) => <Ic {...p}><path d="M12 5v14M5 12h14" /></Ic>
const IconCheckAll = (p: SvgProps) => <Ic {...p}><path d="m3 12 4 4L13 8" /><path d="m13 15 2 2 6-9" /></Ic>
const IconErase = (p: SvgProps) => <Ic {...p}><path d="M4 12h16" /></Ic>
const IconTrash = (p: SvgProps) => <Ic {...p}><path d="M3 6h18M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></Ic>
const IconSound = (p: SvgProps) => <Ic {...p}><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></Ic>
const IconReplay = (p: SvgProps) => <Ic {...p}><path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 4v5h-5" /></Ic>
const IconQuit = (p: SvgProps) => <Ic {...p}><path d="M14 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8" /><path d="M17 8.5 20.5 12 17 15.5" /><path d="M20.5 12H9" /></Ic>
const IconDev = (p: SvgProps) => <Ic {...p}><rect x="8" y="2.5" width="8" height="19" rx="2.5" /><path d="M11 5.5h2" /></Ic>
const IconCopy = (p: SvgProps) => <Ic {...p}><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5" /></Ic>

/* ==========================================================================
   背景：玻璃要有东西可以折射 —— 柔和暖色光斑 + 极细颗粒
   用 radial-gradient 而不是 blur：skill 明确说玻璃看不见 CSS filter
   ========================================================================== */
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3'/><feColorMatrix type='saturate' values='0'/></filter><rect width='160' height='160' filter='url(%23n)' opacity='.55'/></svg>\")"

function Backdrop() {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-[#fff7f0]">
      <span className="absolute -left-[10%] -top-[18%] size-[62vw] rounded-full opacity-90"
        style={{ background: 'radial-gradient(closest-side, #ff9d4d, rgba(255,157,77,0) 72%)' }} />
      <span className="absolute -right-[12%] -top-[14%] size-[54vw] rounded-full opacity-90"
        style={{ background: 'radial-gradient(closest-side, #ffcb70, rgba(255,203,112,0) 72%)' }} />
      <span className="absolute -bottom-[26%] left-[24%] size-[70vw] rounded-full opacity-85"
        style={{ background: 'radial-gradient(closest-side, #ffb87a, rgba(255,184,122,0) 74%)' }} />
      <span className="absolute bottom-[6%] right-[22%] size-[26vw] rounded-full opacity-70"
        style={{ background: 'radial-gradient(closest-side, #ffe6b8, rgba(255,230,184,0) 70%)' }} />
      <span className="absolute inset-0 opacity-[0.13] mix-blend-multiply"
        style={{ backgroundImage: GRAIN, backgroundSize: '160px 160px' }} />
    </div>
  )
}

/* ==========================================================================
   面板：玻璃归控件，面板是朴素元素（skill: Glass on the controls, plain panels）
   ========================================================================== */
function Panel({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <section className={`flex min-h-0 flex-col rounded-3xl border border-white/60 bg-white/45 ${className}`}>
      {children}
    </section>
  )
}

/* ==========================================================================
   主应用
   ========================================================================== */
type RunTerm = { w: string; h: string; u: string }
type RunState = { list: RunTerm[]; i: number; mode: Mode }
type Confirm = { msg: string; okText: string; fn: () => void }

export default function App() {
  const [S, setS] = useState<State>(() => blank())
  const [ready, setReady] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [view, setView] = useState<'home' | 'run'>('home')
  const [run, setRun] = useState<RunState | null>(null)
  const [ansShown, setAnsShown] = useState(false)
  const [histOpen, setHistOpen] = useState(false)
  const [hf, setHf] = useState({ type: 'all', grade: 'all', tag: 'all' })
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; val: string } | null>(null)
  const [bakOpen, setBakOpen] = useState(false)
  const [bakText, setBakText] = useState('')
  const [done, setDone] = useState<Rec | null>(null)
  const [portrait, setPortrait] = useState(false)

  /* 发音引擎读到最新状态，避免闭包过期 */
  const sRef = useRef(S)
  sRef.current = S
  const speech = useSpeech({
    getRate: () => sRef.current.rate,
    getRep: () => sRef.current.rep,
    getPref: () => sRef.current.voicePref,
    onError: useCallback((m: string) => toast.error(m), []),
  })

  /* ---------------------------- 存取 ---------------------------- */
  const persist = useCallback((next: State) => {
    const json = JSON.stringify(next)
    try { localStorage.setItem(LS_KEY, json) } catch { /* 忽略 */ }
    bridge.save(json)
  }, [])

  useEffect(() => {
    let raw = bridge.load()
    if (!raw) { try { raw = localStorage.getItem(LS_KEY) || '' } catch { raw = '' } }
    let loaded = blank()
    if (raw) { try { loaded = normalize(JSON.parse(raw)) } catch { loaded = blank() } }
    setS(loaded)
    setReady(true)
    persist(loaded)
  }, [persist])

  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => persist(S), 400)
    return () => clearTimeout(t)
  }, [S, ready, persist])

  /* ---------------------------- 横竖屏守卫 ---------------------------- */
  useEffect(() => {
    const orient = () => setPortrait(window.innerHeight > window.innerWidth)
    orient()
    window.addEventListener('resize', orient)
    const oc = () => setTimeout(orient, 150)
    window.addEventListener('orientationchange', oc)
    return () => { window.removeEventListener('resize', orient); window.removeEventListener('orientationchange', oc) }
  }, [])

  /* ---------------------------- 派生 ---------------------------- */
  const units = useMemo(() => S.bank[S.mode][S.grade] ?? [], [S])
  const counts = useMemo(() => {
    let sel = 0, tot = 0
    units.forEach((u) => u.items.forEach((it) => { tot++; if (it.s) sel++ }))
    return { sel, tot }
  }, [units])

  const selectedTerms = useCallback((): RunTerm[] => {
    const out: RunTerm[] = []
    units.forEach((u) => u.items.forEach((it) => { if (it.s) out.push({ w: it.w, h: it.h || '', u: u.tag }) }))
    return out
  }, [units])

  const voiceTag = speech.voiceTag(S.voicePref)

  /* ---------------------------- 改写 ---------------------------- */
  const setUnits = useCallback((fn: (list: Unit[]) => Unit[]) => {
    setS((prev) => {
      const list = prev.bank[prev.mode][prev.grade] ?? []
      return {
        ...prev,
        bank: { ...prev.bank, [prev.mode]: { ...prev.bank[prev.mode], [prev.grade]: fn(list) } },
      }
    })
  }, [])

  const nextTag = useCallback((list: Unit[]) => {
    const used: Record<string, true> = {}
    list.forEach((u) => { used[u.tag] = true })
    let i = 1
    while (used['K' + i]) i++
    return 'K' + i
  }, [])

  /* ---------------------------- 单元操作 ---------------------------- */
  const addUnit = useCallback(() => {
    let tag = ''
    setUnits((list) => {
      tag = nextTag(list)
      const u: Unit = { id: 'u' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100), tag, items: [] }
      return [...list, u]
    })
    toast('已新建单元 ' + tag, { description: '在框里输入内容，逗号分隔' })
  }, [nextTag, setUnits])

  const renameUnit = useCallback((id: string, val: string) => {
    const v = String(val || '').replace(/\s+/g, '').slice(0, 20)
    if (!v) return
    setUnits((list) => list.map((u) => (u.id === id ? { ...u, tag: v } : u)))
  }, [setUnits])

  const delUnit = useCallback((id: string) => {
    setUnits((list) => list.filter((u) => u.id !== id))
    toast.success('单元已删除')
  }, [setUnits])

  const fill = useCallback((id: string, all: boolean) => {
    setUnits((list) => list.map((u) => (u.id === id ? { ...u, items: u.items.map((it) => ({ ...it, s: all })) } : u)))
  }, [setUnits])

  const toggleItem = useCallback((id: string, ix: number) => {
    setUnits((list) => list.map((u) => (u.id === id
      ? { ...u, items: u.items.map((it, j) => (j === ix ? { ...it, s: !it.s } : it)) }
      : u)))
  }, [setUnits])

  const delItem = useCallback((id: string, ix: number) => {
    setUnits((list) => list.map((u) => (u.id === id ? { ...u, items: u.items.filter((_, j) => j !== ix) } : u)))
  }, [setUnits])

  const doAdd = useCallback((id: string) => {
    const text = drafts[id] || ''
    let add = 0, upd = 0, bad = 0
    setUnits((list) => list.map((u) => {
      if (u.id !== id) return u
      const items = [...u.items]
      const put = (w: string, h: string) => {
        const ex = items.findIndex((i) => i.w === w)
        if (ex >= 0) { items[ex] = { ...items[ex], h: h || items[ex].h, s: true }; upd++ }
        else { items.push({ w, h, s: true }); add++ }
      }
      const mode = sRef.current.mode
      if (mode === 'word') parseWords(text).forEach((w) => put(w, ''))
      else {
        const parsed = parseNotes(text)
        parsed.forEach((o) => put(o.w, o.h))
        bad = Math.max(0, countSegments(text) - parsed.length)
      }
      return { ...u, items }
    }))
    setDrafts((d) => ({ ...d, [id]: '' }))
    const mode = sRef.current.mode
    if (!add && !upd) { toast.warning(mode === 'word' ? '没有识别到词语' : '没有识别到「前：后」格式的条目'); return }
    toast.success('保存成功', {
      description: `新增 ${add}${upd ? `，更新 ${upd}` : ''}${bad ? `，忽略无冒号 ${bad} 条` : ''}`,
    })
  }, [drafts, setUnits])

  const selectAllUnits = useCallback((all: boolean) => {
    setUnits((list) => list.map((u) => ({ ...u, items: u.items.map((it) => ({ ...it, s: all })) })))
  }, [setUnits])

  /* ---------------------------- 默写 ---------------------------- */
  const enterRun = useCallback(() => {
    const list = selectedTerms()
    if (!list.length) return
    setRun({ list, i: 0, mode: S.mode })
    setView('run')
    setAnsShown(false)
    if (S.mode === 'word') setTimeout(() => speech.speak(list[0].w), 80)
  }, [S.mode, selectedTerms, speech])

  const addRecord = useCallback((list: RunTerm[], mode: Mode): Rec => {
    const tags: string[] = []
    list.forEach((x) => { if (tags.indexOf(x.u) < 0) tags.push(x.u) })
    const rec: Rec = {
      id: 'h' + Date.now() + Math.floor(Math.random() * 99),
      ts: Date.now(),
      mode,
      grade: S.grade,
      tags,
      items: list.map((x) => ({ w: x.w, h: x.h || '', u: x.u })),
    }
    setS((p) => ({ ...p, hist: [rec, ...p.hist].slice(0, 200) }))
    return rec
  }, [S.grade])

  const exitRun = useCallback(() => {
    speech.stop()
    setRun(null)
    setView('home')
    setAnsShown(false)
  }, [speech])

  const finishRun = useCallback(() => {
    setRun((r) => {
      if (!r) return r
      speech.stop()
      const rec = addRecord(r.list, r.mode)
      setDone(rec)
      return r
    })
  }, [addRecord, speech])

  const goNext = useCallback(() => {
    if (!run) return
    if (run.i >= run.list.length - 1) { finishRun(); return }
    setRun({ ...run, i: run.i + 1 })
    setAnsShown(false)
  }, [finishRun, run])

  const goPrev = useCallback(() => {
    if (!run) return
    if (run.i <= 0) { toast('已经是第一条了'); return }
    setRun({ ...run, i: run.i - 1 })
    setAnsShown(false)
  }, [run])

  /* 翻页即发音 + 轻震（副作用放在 effect 里） */
  useEffect(() => {
    if (view !== 'run' || !run) return
    if (run.mode === 'word') speech.speak(run.list[run.i].w)
    bridge.buzz(10)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.i, view])

  /* ---------------------------- 记录 ---------------------------- */
  const histFiltered = useMemo(() => S.hist.filter((h) => {
    if (hf.type !== 'all' && h.mode !== hf.type) return false
    if (hf.grade !== 'all' && h.grade !== hf.grade) return false
    if (hf.tag !== 'all' && (h.tags || []).indexOf(hf.tag) < 0) return false
    return true
  }), [S.hist, hf])

  const histOptions = useMemo(() => {
    const gs: string[] = [], ts: string[] = []
    S.hist.forEach((h) => {
      if (gs.indexOf(h.grade) < 0) gs.push(h.grade)
      ;(h.tags || []).forEach((t) => { if (ts.indexOf(t) < 0) ts.push(t) })
    })
    gs.sort((a, b) => GRADES.indexOf(a as Grade) - GRADES.indexOf(b as Grade))
    ts.sort()
    return { gs, ts }
  }, [S.hist])

  /* ---------------------------- 备份 ---------------------------- */
  const doExport = useCallback(() => {
    const json = JSON.stringify(S)
    const path = bridge.export(json)
    if (path) { toast.success('已导出', { description: path }); return }
    try {
      const blob = new Blob([json], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = '语文默写_备份.json'
      document.body.appendChild(a)
      a.click()
      toast.success('已下载备份文件')
    } catch { toast.error('导出失败，请用「复制」') }
  }, [S])

  const doRestore = useCallback(() => {
    let d: State
    try { d = normalize(JSON.parse(bakText)) } catch { toast.error('内容不是有效 JSON'); return }
    if (!d || !d.bank) { toast.error('这不是本 App 的备份内容'); return }
    setConfirm({
      msg: '这会用备份覆盖当前全部词库与记录，无法撤销。',
      okText: '用备份覆盖',
      fn: () => { setS(d); persist(d); setBakOpen(false); toast.success('恢复完成') },
    })
  }, [bakText, persist])

  /* ---------------------------- 返回键 ---------------------------- */
  useEffect(() => {
    const back = () => {
      if (done) { setDone(null); exitRun(); return true }
      if (bakOpen) { setBakOpen(false); return true }
      if (renaming) { setRenaming(null); return true }
      if (confirm) { setConfirm(null); return true }
      if (histOpen) { setHistOpen(false); return true }
      if (run) {
        setConfirm({
          msg: `已默的 ${run.i + 1} 条会存入记录，之后可以重来。`,
          okText: '退出并存记录',
          fn: () => { addRecord(run.list.slice(0, run.i + 1), run.mode); exitRun() },
        })
        return true
      }
      bridge.toast('再按一次返回键退出应用')
      return false
    }
    ;(window as unknown as { ywBack: () => boolean }).ywBack = back
  }, [addRecord, bakOpen, confirm, done, exitRun, histOpen, renaming, run])

  /* ---------------------------- 快捷键 ---------------------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!run || view !== 'run') return
      if (e.key === 'ArrowLeft') goPrev()
      else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); goNext() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [goNext, goPrev, run, view])

  const pvBig = S.mode === 'word' ? '字词默写' : '注释默写'

  /* ============================ 渲染 ============================ */
  return (
    <div className="h-dvh w-full text-neutral-900">
      <Backdrop />

      {portrait && (
        <div className="absolute inset-x-0 top-0 z-50 flex justify-center p-3">
          <div className="flex items-center gap-2 rounded-2xl bg-neutral-900/80 px-4 py-2 text-sm text-white">
            <IconDev className="size-4" />请把平板横过来使用
          </div>
        </div>
      )}

      {view === 'home' ? (
        <HomeView
          S={S} units={units} counts={counts} drafts={drafts} voiceTag={voiceTag} pvBig={pvBig}
          onMode={(m) => setS((p) => ({ ...p, mode: m }))}
          onGrade={(g) => setS((p) => ({ ...p, grade: g }))}
          onRep={(v) => setS((p) => ({ ...p, rep: v }))}
          onRate={(v) => setS((p) => ({ ...p, rate: v }))}
          onVoicePref={(v) => {
            setS((p) => ({ ...p, voicePref: v }))
            toast(v === 'online' ? '已切为在线发音' : nativeTtsOk() ? '自动：优先本机语音' : '自动：本机不可用，走在线')
          }}
          onAddUnit={addUnit}
          onRename={(id) => { const u = units.find((x) => x.id === id); if (u) setRenaming({ id, val: u.tag }) }}
          onDelete={(id) => {
            const u = units.find((x) => x.id === id)
            setConfirm({
              msg: `单元「${u?.tag}」里的 ${u?.items.length ?? 0} 条内容会一起删除，无法撤销。`,
              okText: '删掉这个单元',
              fn: () => delUnit(id),
            })
          }}
          onFill={fill}
          onToggle={toggleItem}
          onDelItem={delItem}
          onDraft={(id, v) => setDrafts((d) => ({ ...d, [id]: v }))}
          onSaveUnit={(id) => doAdd(id)}
          onSelAll={() => {
            if (!units.length) { toast('还没有单元'); return }
            const all = units.every((u) => u.items.length && u.items.every((i) => i.s))
            selectAllUnits(!all)
          }}
          onSelNone={() => selectAllUnits(false)}
          onHist={() => setHistOpen(true)}
          onBackup={() => { setBakText(JSON.stringify(S)); setBakOpen(true) }}
          onStartAction={() => new Promise<void>((r) => setTimeout(r, 300))}
          onEnterRun={enterRun}
        />
      ) : (
        run && (
          <RunView
            run={run} grade={S.grade} voiceTag={voiceTag} ansShown={ansShown}
            onToggleAns={() => { setAnsShown((v) => !v); bridge.buzz(8) }}
            onPrev={goPrev} onNext={goNext}
            onReplay={() => {
              if (run.mode === 'word') { speech.speak(run.list[run.i].w); toast('🔊 再听一遍') }
              else setAnsShown((v) => !v)
            }}
            onQuit={() => setConfirm({
              msg: `已默的 ${run.i + 1} 条会存入记录，之后可以重来。`,
              okText: '退出并存记录',
              fn: () => { addRecord(run.list.slice(0, run.i + 1), run.mode); exitRun() },
            })}
          />
        )
      )}

      {/* 记录页：必须是覆盖层。
          根容器是普通文档流，若与首页并列渲染会被挤到视窗下方（body 有 overflow:hidden，够不到）。 */}
      {histOpen && (
        <div className="fixed inset-0 z-40 bg-[#fff7f0]/88 backdrop-blur-2xl">
          <HistView
            total={S.hist.length} list={histFiltered} hf={hf} gs={histOptions.gs} ts={histOptions.ts}
            onFilter={(patch) => setHf((p) => ({ ...p, ...patch }))}
            onClose={() => setHistOpen(false)}
            onClear={() => setConfirm({
              msg: '全部默写记录会清空，词库不受影响。',
              okText: '清空记录',
              fn: () => { setS((p) => ({ ...p, hist: [] })); toast.success('已清空') },
            })}
            onBackup={() => { setBakText(JSON.stringify(S)); setBakOpen(true) }}
          />
        </div>
      )}

      {/* 完成页 */}
      {done && (
        <DoneView rec={done} onClose={() => { setDone(null); exitRun() }}
          onAgain={() => {
            const list = run?.list ?? []
            setDone(null)
            if (list.length) { setRun({ list, i: 0, mode: done.mode }); setAnsShown(false); toast('重新开始这一组') }
          }}
          onHist={() => { setDone(null); exitRun(); setHistOpen(true) }} />
      )}

      {/* 重命名 */}
      <GlassDialog open={!!renaming} onOpenChange={(o) => { if (!o) setRenaming(null) }}>
        <GlassDialogContent>
          <GlassDialogTitle>重命名单元</GlassDialogTitle>
          <GlassDialogDescription>名字会显示在单元卡片和默写记录里。</GlassDialogDescription>
          <form method="dialog" className="flex flex-col gap-4"
            onSubmit={(e) => { const v = String(new FormData(e.currentTarget).get('tag') || ''); if (renaming) renameUnit(renaming.id, v) }}>
            <input name="tag" aria-label="单元名称" required autoComplete="off"
              defaultValue={renaming?.val}
              className="-mx-2 h-12 rounded-full bg-current/8 px-5 outline-none placeholder:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ef5a0b]" />
            <GlassDialogFooter>
              <GlassDialogClose onClick={() => setRenaming(null)}>取消</GlassDialogClose>
              <GlassDialogClose type="submit" variant="solid">保存名称</GlassDialogClose>
            </GlassDialogFooter>
          </form>
        </GlassDialogContent>
      </GlassDialog>

      {/* 备份 */}
      <GlassDialog open={bakOpen} onOpenChange={setBakOpen}>
        <GlassDialogContent className="w-[min(720px,92vw)] max-w-none">
          <GlassDialogTitle>词库备份</GlassDialogTitle>
          <GlassDialogDescription>复制走这段内容就能留底；把备份粘回来可以整体恢复。</GlassDialogDescription>
          <textarea value={bakText} onChange={(e) => setBakText(e.target.value)} spellCheck={false}
            className="h-44 w-full resize-none overflow-y-auto rounded-2xl bg-current/8 p-3 font-mono text-xs outline-none" />
          <div className="flex flex-wrap items-center gap-2">
            <GlassButton icon={<IconCopy />} iconPosition="start"
              onClick={() => {
                let ok = false
                try { void navigator.clipboard.writeText(bakText); ok = true } catch { ok = false }
                toast(ok ? '已复制，可存到备忘录' : '请长按输入框全选后复制')
              }}>复制</GlassButton>
            <GlassButton icon={<IconBackup />} iconPosition="start" onClick={doExport}>导出文件</GlassButton>
            <GlassButton icon={<IconImport />} iconPosition="start"
              onClick={() => {
                const raw = bridge.readBackup()
                if (!raw) { toast.warning('Download 里没有「语文默写_备份.json」'); return }
                setBakText(raw); toast('已读取，点「用备份覆盖」生效')
              }}>读取文件</GlassButton>
          </div>
          <GlassDialogFooter>
            <GlassDialogClose>关闭</GlassDialogClose>
            <GlassDialogClose variant="solid" onClick={doRestore}>用备份覆盖</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* 确认框：回答写动词，主操作在最后（skill 规定） */}
      <GlassDialog alert open={!!confirm} onOpenChange={(o) => { if (!o) setConfirm(null) }}>
        <GlassDialogContent>
          <GlassDialogTitle>请确认</GlassDialogTitle>
          <GlassDialogDescription>{confirm?.msg}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setConfirm(null)}>取消</GlassDialogClose>
            <GlassDialogClose variant="solid" onClick={() => { confirm?.fn(); setConfirm(null) }}>
              {confirm?.okText || '继续'}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassToaster title="通知" labels={{ less: '收起', clear: '全部清空' }} />
    </div>
  )
}

/* ==========================================================================
   首页
   ========================================================================== */
function HomeView(props: {
  S: State
  units: Unit[]
  counts: { sel: number; tot: number }
  drafts: Record<string, string>
  voiceTag: string
  pvBig: string
  onMode: (m: Mode) => void
  onGrade: (g: Grade) => void
  onRep: (v: number) => void
  onRate: (v: number) => void
  onVoicePref: (v: State['voicePref']) => void
  onAddUnit: () => void
  onRename: (id: string) => void
  onDelete: (id: string) => void
  onFill: (id: string, all: boolean) => void
  onToggle: (id: string, ix: number) => void
  onDelItem: (id: string, ix: number) => void
  onDraft: (id: string, v: string) => void
  onSaveUnit: (id: string) => void
  onSelAll: () => void
  onSelNone: () => void
  onHist: () => void
  onBackup: () => void
  onStartAction: () => Promise<void>
  onEnterRun: () => void
}) {
  const { S, units, counts, drafts, voiceTag, pvBig } = props
  const showWordOpts = S.mode === 'word'

  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)]">
      {/* ---- 顶栏：名字在一端，动作在另一端，主控制在中间 ---- */}
      <header className="flex h-16 items-center gap-3 px-4">
        <div className="flex items-center gap-2.5">
          {/* 品牌标记：跟随主题的暖橙渐变，不做成黑块（整页只有玻璃和暖色） */}
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#ff9142] to-[#e8540a] text-sm font-bold text-white shadow-[0_2px_6px_rgba(232,84,10,.3),inset_0_1px_0_rgba(255,255,255,.5)]">语</span>
          <h1 className="text-lg font-semibold tracking-tight">语文默写</h1>
        </div>

        <div className="mx-auto">
          <GlassTabs
            aria-label="默写板块"
            size="lg"
            value={S.mode}
            onValueChange={(v) => props.onMode(v)}
            options={[
              { value: 'word' as Mode, label: '字词默写' },
              { value: 'note' as Mode, label: '注释默写' },
            ]}
          />
        </div>

        <GlassButtonGroup aria-label="词库管理" size="lg" className="shrink-0">
          <GlassButtonGroupItem aria-label="默写记录" onClick={props.onHist} className="px-0">
            <IconHistory className="size-5" />
          </GlassButtonGroupItem>
          <GlassButtonGroupItem aria-label="备份词库" onClick={props.onBackup} className="px-0">
            <IconBackup className="size-5" />
          </GlassButtonGroupItem>
        </GlassButtonGroup>
      </header>

      {/* ---- 主体：左侧是这一屏在做什么，右侧是词库 ---- */}
      <main className="grid min-h-0 grid-cols-[minmax(300px,26%)_minmax(0,1fr)] gap-3 px-3 pb-3">
        <Panel className="p-4">
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-semibold tracking-tight">{pvBig}</p>
            {showWordOpts && <span className="text-xs text-neutral-500">{voiceTag}</span>}
          </div>

          <GlassCard className="mt-3 p-4">
            <p className="text-[13px] leading-relaxed text-neutral-600">
              {S.mode === 'word' ? (
                <>右侧分单元录入词语（逗号分隔），勾选后开始。<br />
                  默写时<b className="text-neutral-900">整屏空白</b>：进入每个词自动播报读音；点<b className="text-neutral-900">左半屏</b>上一个、<b className="text-neutral-900">右半屏</b>下一个。</>
              ) : (
                <>录入格式 <b className="text-neutral-900">为：担任</b>（冒号前=题目，冒号后=答案），逗号分隔多条。<br />
                  默写时中间白卡<b className="text-neutral-900">只显示冒号前</b>，<b className="text-neutral-900">点卡片</b>出现答案。本板块<b className="text-neutral-900">不发音</b>。</>
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(S.mode === 'word'
                ? [['K1', '克己复礼，旁骛，飘逸，困穷'], ['默写中', '听到读音 → 纸上写词 → 点右半屏']]
                : [['K1', '为：担任，患：担忧，亡：逃跑'], ['默写中', '卡上只显示「为」']]
              ).map(([k, v]) => (
                <span key={k} className="rounded-lg border border-white/80 bg-white/70 px-2 py-1 text-[11.5px] leading-snug text-neutral-700">
                  <b className="text-neutral-900">{k}</b> {v}
                </span>
              ))}
            </div>
          </GlassCard>

          <div className="mt-3 flex items-center gap-2 text-sm">
            <span className="text-neutral-500">已选</span>
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-[#e8540a]">{counts.sel}</span>
            <span className="text-neutral-400">/ 共 {counts.tot}</span>
            <div className="ml-auto flex items-center gap-2">
              <GlassButton size="sm" onClick={props.onSelAll}>全选</GlassButton>
              <GlassButton size="sm" onClick={props.onSelNone}>清空</GlassButton>
            </div>
          </div>

          {/* 发音设置：一个 popover 收着，页面照旧可用 */}
          {showWordOpts && (
            <GlassPopover>
              <GlassPopoverTrigger>
                <IconSound className="size-5" />
                发音设置
              </GlassPopoverTrigger>
              <GlassPopoverContent>
                <GlassPopoverDescription>这一组的读法，改完直接生效。</GlassPopoverDescription>
                <div className="mt-1 flex flex-col gap-4">
                  <div>
                    <p className="mb-1.5 text-xs text-neutral-500">播放遍数</p>
                    <GlassTabs aria-label="播放遍数" size="md"
                      value={String(S.rep)}
                      onValueChange={(v) => props.onRep(Number(v))}
                      options={[1, 2, 3, 4, 5].map((v) => ({ value: String(v), label: `${v} 遍` }))} />
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs text-neutral-500">语速</p>
                    <GlassTabs aria-label="语速" size="md"
                      value={String(S.rate)}
                      onValueChange={(v) => props.onRate(Number(v))}
                      options={RATES.map((v) => ({ value: String(v), label: v === 1 ? '原速' : `${v}×` }))} />
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs text-neutral-500">发音通道</p>
                    <GlassTabs aria-label="发音通道" size="md"
                      value={S.voicePref === 'online' ? 'online' : 'auto'}
                      onValueChange={(v) => props.onVoicePref(v === 'online' ? 'online' : 'auto')}
                      options={[
                        { value: 'auto', label: '自动' },
                        { value: 'online', label: '在线' },
                      ]} />
                  </div>
                </div>
              </GlassPopoverContent>
            </GlassPopover>
          )}

          {/* 主操作：整屏只此一个，成功后翻到默写页。
              用 clear（透明）玻璃 —— 和左栏其它控件一致。
              skill 硬规定：透明玻璃背后必须有颜色可折，否则读成一块灰药丸，
              所以下面垫一团暖光，它是给玻璃折的，不是画上去的装饰。 */}
          <div className="relative mt-auto pt-4">
            <span
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-full -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                background:
                  'radial-gradient(closest-side, rgba(239,90,11,.52), rgba(255,164,71,.26) 58%, rgba(255,164,71,0))',
              }}
            />
            <GlassActionButton
              size="lg"
              className="relative w-full"
              pendingLabel="准备中"
              successLabel="开始"
              onAction={props.onStartAction}
              sweep={{
                change: props.onEnterRun,
                from: 'top',
                colors: ['#7a2400', '#ef5a0b', '#ffa347', '#ffe1c4'],
              }}
            >
              开始默写{counts.sel ? `（${counts.sel}）` : ''}
            </GlassActionButton>
          </div>
        </Panel>

        {/* 右：词库 */}
        <Panel className="p-0">
          <div className="flex h-16 items-center gap-3 px-4">
            <GlassSelect
              label="年级"
              className="w-40"
              value={S.grade}
              onValueChange={(v) => v && props.onGrade(v as Grade)}
              options={GRADES.map((g) => ({ value: g, label: g }))}
            />
            <p className="text-sm font-semibold">
              {units.length ? `${units.length} 个单元` : '暂无单元'}
            </p>
            <div className="ml-auto">
              <GlassButtonGroup aria-label="词库操作" size="lg">
                <GlassButtonGroupItem reveal="新建单元" onClick={props.onAddUnit} className="px-0">
                  <IconPlus className="size-5" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
            {!units.length && (
              <div className="grid place-items-center rounded-2xl border border-dashed border-neutral-300 py-14 text-center text-[13px] leading-loose text-neutral-500">
                <span className="mb-2 grid size-9 place-items-center rounded-xl border border-dashed border-neutral-300 text-lg text-neutral-400">＋</span>
                点右上角 <b className="text-neutral-700">＋</b> 新建默写单元（自动命名 K1、K2、K3…）<br />
                点单元名字可以改名
              </div>
            )}

            {units.map((u) => (
              <UnitCard
                key={u.id} unit={u} mode={S.mode} draft={drafts[u.id] || ''}
                onRename={() => props.onRename(u.id)}
                onDelete={() => props.onDelete(u.id)}
                onFill={(all) => props.onFill(u.id, all)}
                onToggle={(ix) => props.onToggle(u.id, ix)}
                onDelItem={(ix) => props.onDelItem(u.id, ix)}
                onDraft={(v) => props.onDraft(u.id, v)}
                onSave={() => props.onSaveUnit(u.id)}
              />
            ))}
          </div>
        </Panel>
      </main>
    </div>
  )
}

/* ==========================================================================
   一个单元卡片
   ========================================================================== */
function UnitCard(props: {
  unit: Unit
  mode: Mode
  draft: string
  onRename: () => void
  onDelete: () => void
  onFill: (all: boolean) => void
  onToggle: (ix: number) => void
  onDelItem: (ix: number) => void
  onDraft: (v: string) => void
  onSave: () => void
}) {
  const { unit, mode, draft } = props
  const sel = unit.items.filter((i) => i.s).length
  const full = unit.items.length > 0 && sel === unit.items.length
  const ph = mode === 'word'
    ? '输入词语，用逗号隔开。例：克己复礼，旁骛，飘逸，困穷'
    : '输入「前：后」，用逗号隔开。例：为：担任，患：担忧，亡：逃跑'

  return (
    <div className="rounded-2xl border border-white/70 bg-white/55 p-3">
      <div className="flex items-center gap-2">
        <button onClick={props.onRename}
          className="rounded-lg border border-dashed border-amber-400/70 px-2 py-1 text-xs font-semibold text-[#b4590f] hover:bg-amber-50">
          {unit.tag}
        </button>
        <span className={`text-[11.5px] ${full ? 'text-emerald-600' : 'text-neutral-500'}`}>
          {unit.items.length} 条{sel ? ` · ${sel}/${unit.items.length}` : ' · 未选'}
        </span>
        <div className="ml-auto">
          <GlassButtonGroup aria-label={`${unit.tag} 操作`} size="md">
            <GlassButtonGroupItem aria-label="全选本单元" onClick={() => props.onFill(true)} className="px-0">
              <IconCheckAll className="size-4" />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem aria-label="本单元一个都不选" onClick={() => props.onFill(false)} className="px-0">
              <IconErase className="size-4" />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem aria-label="删除单元" onClick={props.onDelete} className="px-0">
              <IconTrash className="size-4" />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>
      </div>

      <div className="mt-2.5 flex items-stretch gap-2">
        <textarea value={draft} placeholder={ph} spellCheck={false}
          onChange={(e) => props.onDraft(e.target.value)}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); props.onSave() } }}
          className="min-h-[42px] flex-1 resize-y rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-[13px] leading-relaxed outline-none placeholder:text-neutral-400 focus:border-amber-300" />
        {/* skill: 密集表单里重复出现的按钮不用玻璃，玻璃只留给真正重要的动作 */}
        <button type="button" onClick={props.onSave}
          className="shrink-0 self-start rounded-xl border border-amber-300/70 bg-gradient-to-b from-white to-amber-50 px-4 py-2 text-[13px] font-semibold text-[#c14f06] shadow-[inset_0_1px_0_#fff] transition-colors hover:from-amber-50 hover:to-amber-100 active:scale-[.97]">
          保存
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {!unit.items.length ? (
          <p className="py-2 text-[12.5px] text-neutral-400">这个单元还是空的 —— 在上面的框里输入内容，用逗号隔开，点「保存」</p>
        ) : unit.items.map((it, ix) => (
          <span key={ix}
            className={`inline-flex max-w-full items-center gap-1.5 rounded-xl border px-2 py-1.5 transition-colors ${
              it.s ? 'border-amber-300/80 bg-gradient-to-b from-white to-amber-50' : 'border-white/80 bg-white/60'
            }`}>
            <Checkbox checked={it.s} onChange={() => props.onToggle(ix)} label="" size="sm" color="#e8540a" />
            <button onClick={() => props.onToggle(ix)} className="min-w-0 text-left" title="点击勾选 / 取消">
              <span className="block truncate text-[13px] text-neutral-800">
                {it.w}
                {it.h ? <em className="ml-1 text-[11.5px] not-italic text-neutral-400">
                  {it.h.length > 26 ? it.h.slice(0, 26) + '…' : it.h}</em> : null}
              </span>
            </button>
            <button onClick={() => props.onDelItem(ix)} aria-label="删除这一条"
              className="shrink-0 px-0.5 text-[13px] leading-none text-neutral-300 transition-colors hover:text-rose-500">
              ✕
            </button>
          </span>
        ))}
      </div>
    </div>
  )
}

/* ==========================================================================
   默写页：整屏空白，左右半屏翻页
   ========================================================================== */
function RunView(props: {
  run: RunState
  grade: string
  voiceTag: string
  ansShown: boolean
  onToggleAns: () => void
  onPrev: () => void
  onNext: () => void
  onReplay: () => void
  onQuit: () => void
}) {
  const { run, ansShown } = props
  const it = run.list[run.i]
  const zone = useRef({ sx: 0, sy: 0 })
  const lastTap = useRef(0)

  const tap = (dir: -1 | 1) => {
    const now = Date.now()
    if (now - lastTap.current < 260) return
    lastTap.current = now
    if (dir > 0) props.onNext()
    else props.onPrev()
  }
  const zoneProps = (dir: -1 | 1) => ({
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.changedTouches[0]
      zone.current = { sx: t.clientX, sy: t.clientY }
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const t = e.changedTouches[0]
      if (Math.abs(t.clientX - zone.current.sx) > 26 || Math.abs(t.clientY - zone.current.sy) > 26) return
      tap(dir)
    },
    onClick: () => tap(dir),
  })

  return (
    <div className="relative grid h-dvh grid-rows-[auto_auto_minmax(0,1fr)] select-none">
      <header className="flex h-14 items-center gap-3 px-4">
        <GlassButtonGroup aria-label="默写控制" size="md">
          <GlassButtonGroupItem reveal="退出" onClick={props.onQuit} className="px-0">
            <IconQuit className="size-5" />
          </GlassButtonGroupItem>
        </GlassButtonGroup>

        <span className="mx-auto truncate text-sm text-neutral-500">
          {it.u} · {props.grade}{run.mode === 'word' ? ` · ${props.voiceTag}` : ''}
        </span>

        <span className="text-sm tabular-nums text-neutral-500">{run.i + 1} / {run.list.length}</span>

        {run.mode === 'word' && (
          <GlassButtonGroup aria-label="重听" size="md">
            <GlassButtonGroupItem reveal="再听一遍" onClick={props.onReplay} className="px-0">
              <IconReplay className="size-5" />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        )}
      </header>

      <div className="px-4 pb-3">
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/60">
          <div className="h-full rounded-full bg-[#ef5a0b] transition-[width] duration-300"
            style={{ width: `${((run.i + 1) / run.list.length) * 100}%` }} />
        </div>
      </div>

      <main className="relative grid min-h-0 place-items-center">
        {run.mode === 'note' ? (
          <GlassCard live className="w-[min(600px,70vw)] p-10">
            <button onClick={props.onToggleAns} className="block w-full text-center">
              <p className="text-[13px] text-neutral-500">默写第 {run.i + 1} 条 · 写出对应的注释内容</p>
              <p className="mt-4 text-5xl font-semibold tracking-wide text-neutral-900">{it.w}</p>
              <div className={`mt-5 min-h-8 text-lg leading-relaxed text-[#c14f06] transition ${ansShown ? 'opacity-100 blur-0' : 'opacity-0 blur-[6px]'}`}>
                {it.h || '（这条没有填答案）'}
              </div>
              <p className="mt-4 text-xs text-neutral-400">点卡片看答案 · 左半屏上一个 · 右半屏下一个</p>
            </button>
          </GlassCard>
        ) : (
          <p className="text-sm text-neutral-400">听到读音 → 纸上写词 → 点右半屏</p>
        )}
      </main>

      <div {...zoneProps(-1)} aria-label="上一个"
        className="absolute bottom-0 left-0 top-24 w-1/2 cursor-w-resize active:bg-white/25" />
      <div {...zoneProps(1)} aria-label="下一个"
        className="absolute bottom-0 right-0 top-24 w-1/2 cursor-e-resize active:bg-white/25" />
    </div>
  )
}

/* ==========================================================================
   记录页
   ========================================================================== */
function HistView(props: {
  total: number
  list: Rec[]
  hf: { type: string; grade: string; tag: string }
  gs: string[]
  ts: string[]
  onFilter: (patch: Partial<{ type: string; grade: string; tag: string }>) => void
  onClose: () => void
  onClear: () => void
  onBackup: () => void
}) {
  const { list, hf } = props
  const fmt = (ts: number) => {
    const d = new Date(ts), p = (n: number) => (n < 10 ? '0' : '') + n
    return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`
  }
  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)]">
      <header className="flex h-16 items-center gap-3 px-4">
        <GlassButtonGroup aria-label="记录操作" size="lg" className="shrink-0">
          <GlassButtonGroupItem reveal="返回" onClick={props.onClose} className="px-0">
            <IconQuit className="size-5" />
          </GlassButtonGroupItem>
        </GlassButtonGroup>
        <h2 className="text-lg font-semibold tracking-tight">默写记录</h2>
        <span className="text-sm text-neutral-500">{list.length} / {props.total} 条</span>
        <div className="ml-auto flex items-center gap-3">
          <GlassButton material="tinted" size="lg" className="border border-black/10 bg-white text-neutral-900"
            onClick={props.onBackup}>备份词库</GlassButton>
          <GlassButton material="tinted" size="lg" className="bg-rose-600 text-white"
            onClick={props.onClear}>清空记录</GlassButton>
        </div>
      </header>

      <main className="grid min-h-0 grid-cols-[minmax(0,1fr)_240px] gap-3 px-3 pb-3">
        <Panel className="min-h-0 overflow-y-auto p-3">
          {!list.length ? (
            <div className="grid h-full place-items-center text-[13px] leading-loose text-neutral-500">
              {props.total ? '该筛选条件下没有记录' : '还没有默写记录 —— 完成一次默写后会自动保存在这里'}
            </div>
          ) : (
            <div className="space-y-2">
              {list.map((h) => (
                <details key={h.id} className="group rounded-2xl border border-white/70 bg-white/60 px-3 py-2.5">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px]">
                    <span className="tabular-nums text-neutral-400">{fmt(h.ts)}</span>
                    <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${h.mode === 'word' ? 'bg-amber-100 text-[#b4590f]' : 'bg-sky-100 text-sky-700'}`}>
                      {h.mode === 'word' ? '字词' : '注释'}
                    </span>
                    <span className="text-neutral-600">{h.grade} · {(h.tags || []).join('/')}</span>
                    <span className="ml-auto text-neutral-400">{h.items.length} 个</span>
                    <span className="text-neutral-300 transition-transform group-open:rotate-90">▶</span>
                  </summary>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {h.mode === 'word'
                      ? h.items.map((x, i) => (
                        <span key={i} className="rounded-lg border border-white/80 bg-white/80 px-2 py-1 text-[12.5px]">
                          {x.w}<i className="ml-1 text-[10.5px] not-italic text-neutral-400">{x.u}</i>
                        </span>
                      ))
                      : h.items.map((x, i) => (
                        <span key={i} className="inline-flex items-baseline gap-1.5 rounded-lg border border-white/80 bg-white/80 px-2 py-1 text-[12.5px]">
                          <i className="not-italic text-neutral-500">{x.w}</i>
                          <em className="not-italic font-medium text-[#c14f06]">{x.h || '—'}</em>
                        </span>
                      ))}
                  </div>
                </details>
              ))}
            </div>
          )}
        </Panel>

        {/* 筛选：值在多者中取一 → 一排选项（Tabs 就是一个会滑动的选择） */}
        <Panel className="min-h-0 overflow-y-auto p-3">
          <p className="mb-2 text-xs text-neutral-500">板块</p>
          <GlassTabs aria-label="板块筛选" size="md" orientation="vertical" className="w-full"
            value={hf.type} onValueChange={(v) => props.onFilter({ type: v })}
            options={[{ value: 'all', label: '全部' }, { value: 'word', label: '字词' }, { value: 'note', label: '注释' }]} />

          <p className="mb-2 mt-4 text-xs text-neutral-500">年级</p>
          <GlassTabs aria-label="年级筛选" size="md" orientation="vertical" className="w-full"
            value={hf.grade} onValueChange={(v) => props.onFilter({ grade: v })}
            options={[{ value: 'all', label: '全部' }, ...props.gs.map((g) => ({ value: g, label: g }))]} />

          {props.ts.length > 0 && (
            <>
              <p className="mb-2 mt-4 text-xs text-neutral-500">单元</p>
              <GlassTabs aria-label="单元筛选" size="md" orientation="vertical" className="w-full"
                value={hf.tag} onValueChange={(v) => props.onFilter({ tag: v })}
                options={[{ value: 'all', label: '全部' }, ...props.ts.map((t) => ({ value: t, label: t }))]} />
            </>
          )}
        </Panel>
      </main>
    </div>
  )
}

/* ==========================================================================
   完成页
   ========================================================================== */
function DoneView(props: { rec: Rec; onClose: () => void; onAgain: () => void; onHist: () => void }) {
  const { rec } = props
  return (
    <div className="absolute inset-0 grid place-items-center bg-neutral-900/25 p-6">
      <GlassCard live className="w-[min(760px,92vw)] p-6">
        <h2 className="text-xl font-semibold tracking-tight">这一组默完了</h2>
        <p className="mt-1 text-[13px] text-neutral-500">
          {rec.mode === 'word' ? '字词' : '注释'} · {rec.grade} · {rec.tags.join('/')} · 共 {rec.items.length} 条（已自动存入记录）
        </p>

        <div className="mt-4 max-h-[46vh] overflow-y-auto">
          <div className="flex flex-wrap gap-1.5">
            {rec.mode === 'word'
              ? rec.items.map((x, i) => (
                <span key={i} className="rounded-xl border border-white/80 bg-white/80 px-2.5 py-1.5 text-sm">
                  <b className="font-semibold text-neutral-900">{x.w}</b>
                  <i className="ml-1 text-[10.5px] not-italic text-neutral-400">{x.u}</i>
                </span>
              ))
              : rec.items.map((x, i) => (
                <span key={i} className="inline-flex items-baseline gap-2 rounded-xl border border-white/80 bg-white/80 px-2.5 py-1.5 text-sm">
                  <i className="not-italic text-neutral-600">{x.w}</i>
                  <em className="not-italic font-medium text-[#c14f06]">{x.h || '—'}</em>
                </span>
              ))}
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2">
          <GlassButton size="lg" onClick={props.onAgain}>再来一遍</GlassButton>
          <GlassButton size="lg" icon={<IconHistory />} iconPosition="start" onClick={props.onHist}>查看记录</GlassButton>
          <div className="ml-auto">
            <GlassButton material="tinted" size="lg" className="bg-[#ef5a0b] text-white" onClick={props.onClose}>回到词库</GlassButton>
          </div>
        </div>
      </GlassCard>
    </div>
  )
}
/* ==========================================================================
   发音引擎：从旧版 index.html 的联网发音模块移植
   通道优先级：1) 本机 TextToSpeech（离线稳） → 2) 在线 <audio> 级联 → 3) 本机 SpeechSynthesis 兜底
   用 <audio> 直连：媒体请求不受 fetch/CORS 限制，成功率远高于 fetch
   ========================================================================== */
import { useCallback, useEffect, useRef } from 'react'
import { bridge, nativeTtsOk } from './native'
import type { VoicePref } from './model'

/** 在线源顺序（实测：有道对语文词条常 500，Google 全通但大陆可能不可达，故只作兜底） */
const SRC: ((t: string) => string)[] = [
  (t) =>
    'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&total=1&idx=0&tl=zh-CN&q=' +
    encodeURIComponent(t),
  (t) => 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(t) + '&type=2',
  (t) => 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(t) + '&type=1',
  (t) => 'https://dict.youdao.com/dictvoice?le=zh&audio=' + encodeURIComponent(t) + '&type=2',
]

export type SpeakApi = {
  speak: (word: string) => void
  stop: () => void
  voiceTag: (pref: VoicePref) => string
}

export function useSpeech(opts: {
  getRate: () => number
  getRep: () => number
  getPref: () => VoicePref
  onError: (msg: string) => void
}): SpeakApi {
  const { getRate, getRep, getPref, onError } = opts
  const audio = useRef<HTMLAudioElement | null>(null)
  const best = useRef(0) // 上次成功的源序号，下次从它开始试
  const gen = useRef(0) // 播报代号：翻页即自增，用于掐掉上一词的残留播报
  const voiceErr = useRef(0)

  useEffect(() => {
    audio.current = new Audio()
    audio.current.preload = 'auto'
    return () => {
      try {
        audio.current?.pause()
      } catch {
        /* 忽略 */
      }
    }
  }, [])

  const stop = useCallback(() => {
    gen.current++
    try {
      audio.current?.pause()
    } catch {
      /* 忽略 */
    }
    try {
      window.speechSynthesis?.cancel()
    } catch {
      /* 忽略 */
    }
    bridge.ttsStop() // 掐掉原生 TTS 排队中的朗读
  }, [])

  /** 本机 SpeechSynthesis 兜底（浏览器 / 无原生桥时） */
  const localSay = useCallback(
    (word: string, times: number, g: number) => {
      if (g !== gen.current) return
      try {
        const sy = window.speechSynthesis
        if (!sy) return
        sy.cancel()
        const n = Math.max(1, Math.min(5, times))
        for (let i = 0; i < n; i++) {
          const u = new SpeechSynthesisUtterance(word)
          u.lang = 'zh-CN'
          u.rate = getRate() || 1
          const v = (sy.getVoices() || []).filter((x) => /^zh/i.test(x.lang))[0]
          if (v) u.voice = v
          sy.speak(u)
        }
      } catch {
        if (!voiceErr.current) {
          voiceErr.current = 1
          onError('发音不可用：请检查网络')
        }
      }
    },
    [getRate, onError],
  )

  /** 播一遍：从 k 号源开始，失败自动换源；g 为本次播报代号 */
  const playOnce = useCallback(
    (word: string, times: number, k: number, g: number) => {
      if (g !== gen.current) return
      const ac = audio.current
      if (!ac) return
      if (k >= SRC.length) {
        localSay(word, times, g)
        return
      }
      let settled = false
      const cleanup = () => {
        clearTimeout(timer)
        ac.onended = null
        ac.onerror = null
      }
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        cleanup()
        playOnce(word, times, k + 1, g)
      }, 7000)

      ac.onended = () => {
        if (settled) return
        settled = true
        cleanup()
        best.current = k
        if (g !== gen.current) return
        if (times > 1) setTimeout(() => playOnce(word, times - 1, k, g), 420)
      }
      ac.onerror = () => {
        if (settled) return
        settled = true
        cleanup()
        playOnce(word, times, k + 1, g)
      }
      try {
        ac.src = SRC[k](word)
        ac.playbackRate = getRate() || 1
        ac.volume = 1
      } catch {
        /* 忽略 */
      }
      const p = ac.play()
      if (p && p.catch)
        p.catch(() => {
          if (!settled) {
            settled = true
            cleanup()
            playOnce(word, times, k + 1, g)
          }
        })
    },
    [getRate, localSay],
  )

  const speak = useCallback(
    (word: string) => {
      const w = String(word || '').trim()
      if (!w) return
      stop() // 先掐掉上一个词（含排队中的重复播报）
      const g = gen.current
      const times = Math.max(1, Math.min(5, getRep() || 2))
      const pref = getPref()
      if (pref !== 'online' && nativeTtsOk()) {
        if (bridge.ttsSay(w, getRate() || 1, times)) return // 本机在读
      }
      playOnce(w, times, best.current, g)
    },
    [getPref, getRate, getRep, playOnce, stop],
  )

  const voiceTag = useCallback((pref: VoicePref) => {
    if (pref === 'online') return '在线发音'
    if (nativeTtsOk()) return '本机语音'
    return '在线发音'
  }, [])

  return { speak, stop, voiceTag }
}
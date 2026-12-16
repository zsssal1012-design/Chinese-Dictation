/* ==========================================================================
   Android 原生桥：window.YwNative（沿用旧版接口，MainActivity 里已注入）
   在线时用原生 TextToSpeech（离线、生僻词稳），否则走在线源
   ========================================================================== */

type NativeBridge = {
  save?: (json: string) => void
  load?: () => string
  ttsOk?: () => boolean
  ttsSay?: (word: string, rate: number, times: number) => boolean
  ttsStop?: () => void
  buzz?: (ms: number) => void
  toast?: (m: string) => void
  export?: (json: string) => string
  readBackup?: () => string
}

export const N: NativeBridge | null =
  (window as unknown as { YwNative?: NativeBridge }).YwNative ?? null

/** 本机 TTS 当前是否可用 */
export function nativeTtsOk(): boolean {
  try {
    return !!(N && N.ttsOk && N.ttsOk())
  } catch {
    return false
  }
}

/** 平台外（浏览器调试）没有桥，这层全部安全降级 */
export const bridge = {
  save(json: string) {
    try {
      if (N && N.save) N.save(json)
    } catch {
      /* 忽略 */
    }
  },
  load(): string {
    try {
      return (N && N.load && N.load()) || ''
    } catch {
      return ''
    }
  },
  ttsSay(word: string, rate: number, times: number): boolean {
    try {
      return !!(N && N.ttsSay && N.ttsSay(word, rate, times))
    } catch {
      return false
    }
  },
  ttsStop() {
    try {
      if (N && N.ttsStop) N.ttsStop()
    } catch {
      /* 忽略 */
    }
  },
  buzz(ms: number) {
    try {
      if (N && N.buzz) N.buzz(ms)
    } catch {
      /* 忽略 */
    }
  },
  toast(m: string) {
    try {
      if (N && N.toast) N.toast(m)
    } catch {
      /* 忽略 */
    }
  },
  export(json: string): string {
    try {
      if (N && N.export) return N.export(json) || ''
    } catch {
      /* 忽略 */
    }
    return ''
  },
  readBackup(): string {
    try {
      if (N && N.readBackup) return N.readBackup() || ''
    } catch {
      /* 忽略 */
    }
    return ''
  },
}

/** 本地存储键（与旧版一致，保证升级后数据不丢） */
export const LS_KEY = 'yw_moxie_v1'
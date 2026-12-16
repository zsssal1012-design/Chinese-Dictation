# Chinese Dictation · 语文默写

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Android%20%7C%20Web%20%7C%20Pad-brightgreen)]()
[![在线体验](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E4%BD%93%E9%AA%8C-GitHub%20Pages-orange)](https://zsssal1012-design.github.io/Chinese-Dictation/)

> 面向初中生的**语文默写练习工具**。字词默写、注释默写、古诗文背诵、在线朗读、默写记录全部内置，
> 一个 HTML 文件跑遍平板、手机、电脑浏览器；也可以装成 Android APK 离线使用。

**🎧 在线体验（零安装，点开即用）**：https://zsssal1012-design.github.io/Chinese-Dictation/

**English**: An offline-first Chinese (language & literature) dictation practice app for middle school students.
Single-file web app + zero-dependency Android WebView shell. No framework, no server, no account.

---

## ✨ 功能

| 模块 | 说明 |
|---|---|
| **字词默写** | 按单元选择要默写的字词，整屏一次呈现，横屏大字排版 |
| **注释默写** | 古诗文注释 → 原文对应练习，适合中考文言文基础 |
| **在线朗读** | 调用系统语音朗读字词与诗文，可「再听一遍」重复播放（需联网） |
| **翻页反馈** | 翻页时轻震反馈，走到哪一页一目了然 |
| **默写记录** | 每次默写自动存入记录，可查看历史、清空记录（不可撤销） |
| **词库导入 / 备份** | 支持「英文,中文」式一行一条的词库粘贴导入，可备份词库、用备份覆盖恢复 |
| **玻璃拟态 UI** | **全新界面**：玻璃拟态（Liquid Glass）视觉，玻璃卡片 / 玻璃按钮 / 玻璃分段控件 / 玻璃弹窗，横屏大屏优化 |
| **离线可用** | 词库与记录本地保存，**不联网也能默写**（仅在线朗读需要网络） |

---

## 🎨 这次更新了什么（v3.4 · 重大 UI 更新）

- UI 全面重写为 **Liquid Glass（玻璃拟态）** 风格，交互反馈更接近系统级原生质感
- 玻璃卡片翻题、玻璃滑杆交卷、玻璃分段控件切换「字词 / 注释」
- 翻页动画 + 微动效 + 轻震反馈，平板上手感更接近纸质翻页
- 布局全面针对**横屏大屏 / 平板**重新排版，字距、行高、可点区域重做
- 页内交互（选择、确认、清空、备份）统一收进玻璃弹窗，减少误触

---

## 🚀 三种用起来的方式

**① 双击就能用（推荐给家长）**
下载 [`dist/chinese-dictation.html`](dist/chinese-dictation.html)，双击用浏览器打开即可。可放桌面、发微信、丢进平板。

**② 装成 App（平板 / 手机）**
安装 [`dist/Chinese-Dictation.apk`](dist/Chinese-Dictation.apk)。横屏全屏、无地址栏，离线可用。

**③ 自己改、自己编译**
```bash
cd web
npm install
npm run dev      # 本地开发预览
npm run build    # 打包成单文件 HTML -> web/dist/index.html
```
```bash
bash build/build-apk.sh    # 走 aapt + javac + dx + zipalign + apksigner 出签名 APK
```
> 重新出包前请自备签名密钥（keystore **不会**进入本仓库）。

---

## 📦 词库格式

一行一条，用**英文逗号**分隔，例如：

```
字词,注音/释义
克己复礼,约束自己，使言行合于礼
```

支持一次粘贴多行批量导入，并可用「备份词库」导出后另存。

---

## 🗂 目录结构

```
web/              React + Vite + Tailwind 源码（构建目标：单文件 HTML）
  src/App.tsx     主应用：字词 / 注释 / 默写 / 记录 / 完成 各视图
  src/lib/        model(数据模型) speech(朗读) native(原生桥接) utils
  src/components/liquid-glass/   玻璃拟态组件库
android/          Android WebView 外壳（AndroidManifest / 图标 / res / assets / MainActivity.java）
build/            出包脚本：aapt + javac + dx + zipalign + apksigner
dist/             直接可用的成品：单文件 HTML + 已签名 APK
```

---

## 🧱 技术栈

React 19 · TypeScript · Vite 6 · Tailwind CSS 4 · 自研 Liquid Glass 组件层 · `vite-plugin-singlefile`（产出单文件）
Android 外壳：纯 `WebView` + `file:///android_asset/index.html`，minSdk 21，版本 3.4。

---

## 🔗 相关项目

- **[English Dictation](https://github.com/zsssal1012-design/English-Dictation)** — 英语默写（单词 / 短语 / 三折叠 / 不规则动词）
- **[moxie](https://github.com/zsssal1012-design/moxie)** — 最早的原型仓库，**已停止更新**，请使用本仓库

## 📄 许可

代码基于 [Apache-2.0](LICENSE) 开源。欢迎提 Issue 反馈问题或想要的功能。
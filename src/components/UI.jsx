import React, { useEffect, useRef, useState } from 'react'
import { GESTURES, PHASES, useStore } from '../store'
import { BGM } from '../assets'
import HandTracker from './HandTracker'

/* ---------------------------------------------------------------------------
 * 旋转的冰晶雪花图标
 * ------------------------------------------------------------------------- */
function SnowflakeIcon({ spinning, size = 34 }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={spinning ? 'animate-spin-slow' : ''}
      style={{ filter: 'drop-shadow(0 0 6px rgba(168,216,255,0.9))' }}
    >
      <g stroke="#dff1ff" strokeWidth="3.4" strokeLinecap="round" fill="none">
        <line x1="50" y1="8" x2="50" y2="92" />
        <line x1="13.6" y1="29" x2="86.4" y2="71" />
        <line x1="13.6" y1="71" x2="86.4" y2="29" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 50 50)`}>
            <path d="M50 12 L40 22 M50 12 L60 22" />
            <path d="M50 30 L42 38 M50 30 L58 38" />
          </g>
        ))}
      </g>
      <circle cx="50" cy="50" r="6" fill="#eaf6ff" />
    </svg>
  )
}

/* ---------------------------------------------------------------------------
 * 底部音乐播放器
 * ------------------------------------------------------------------------- */

/** 解析网易云单曲 / 歌单 / 专辑链接，返回外链播放器所需参数 */
function parseNetEaseLink(input) {
  const text = String(input || '').trim()
  if (!text) return null
  const match = text.match(/[?&#]id=(\d+)/)
  if (!match) return null
  const id = match[1]
  if (/playlist/.test(text)) return { type: 0, id }
  if (/album/.test(text)) return { type: 1, id }
  if (/song/.test(text)) return { type: 2, id }
  return { type: 0, id } // 纯数字默认按歌单处理
}

function MusicPlayer() {
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState(false)
  const [waitingGesture, setWaitingGesture] = useState(false)

  const [playlistUrl, setPlaylistUrl] = useState(() => localStorage.getItem('xmas-playlist-url') || '')
  const [playlistInput, setPlaylistInput] = useState(() => localStorage.getItem('xmas-playlist-url') || '')
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const [playlistError, setPlaylistError] = useState('')
  const playlistUrlRef = useRef(playlistUrl)

  useEffect(() => {
    playlistUrlRef.current = playlistUrl
  }, [playlistUrl])

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
      setPlaying(false)
    } else {
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setError(true))
    }
  }

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onPlay = () => {
      setPlaying(true)
      setWaitingGesture(false)
    }
    const onPause = () => setPlaying(false)
    const onError = () => setError(true)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('error', onError)
    return () => {
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('error', onError)
    }
  }, [])

  /* 自动播放：浏览器默认禁止带声自动播放，
     先尝试直接 play；若被拦截，则等用户第一次交互后自动开始。 */
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const tryPlay = () => {
      if (playlistUrlRef.current) return
      audio.play().catch(() => {
        // 自动播放被拦截，标记等待用户手势
        setWaitingGesture(true)
      })
    }

    tryPlay()

    const onInteract = () => {
      if (audio.paused) tryPlay()
      window.removeEventListener('pointerdown', onInteract)
      window.removeEventListener('keydown', onInteract)
      window.removeEventListener('touchstart', onInteract)
    }
    window.addEventListener('pointerdown', onInteract)
    window.addEventListener('keydown', onInteract)
    window.addEventListener('touchstart', onInteract)
    return () => {
      window.removeEventListener('pointerdown', onInteract)
      window.removeEventListener('keydown', onInteract)
      window.removeEventListener('touchstart', onInteract)
    }
  }, [])

  /* 切换到自定义歌单时暂停默认单曲 */
  useEffect(() => {
    if (playlistUrl) audioRef.current?.pause()
  }, [playlistUrl])

  const customSource = playlistUrl ? parseNetEaseLink(playlistUrl) : null
  const playerHeight = customSource?.type === 0 ? 260 : 66
  const iframeSrc = customSource
    ? `https://music.163.com/outchain/player?type=${customSource.type}&id=${customSource.id}&auto=1&height=${playerHeight}`
    : ''

  const applyPlaylist = () => {
    const parsed = parseNetEaseLink(playlistInput)
    if (!parsed) {
      setPlaylistError('请输入有效的网易云歌单 / 歌曲链接或数字 ID')
      return
    }
    setPlaylistError('')
    const next = playlistInput.trim()
    localStorage.setItem('xmas-playlist-url', next)
    setPlaylistUrl(next)
  }

  const clearPlaylist = () => {
    localStorage.removeItem('xmas-playlist-url')
    setPlaylistUrl('')
    setPlaylistInput('')
    setPlaylistError('')
  }

  const title = `${BGM.title} · ${BGM.artist}`

  const statusText = error
    ? '音频加载失败'
    : playing
      ? 'NOW PLAYING'
      : waitingGesture
        ? '点击任意处开始播放'
        : 'CLICK TO PLAY'

  return (
    <div
      className={`glass-panel animate-breathe pointer-events-auto flex flex-col gap-3 px-5 py-3 ${customSource ? 'w-[460px]' : ''}`}
    >
      {/* 多音源：主音源不可用时浏览器自动回退到下一个 source */}
      <audio ref={audioRef} loop preload="auto">
        <source src={BGM.src} type="audio/mpeg" />
        {BGM.fallbackSrc && <source src={BGM.fallbackSrc} type="audio/mpeg" />}
      </audio>

      {customSource ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] uppercase tracking-[0.22em] text-white">CUSTOM PLAYLIST</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPlaylistOpen(true)}
                className="glass-button px-3 py-1.5 text-[11px]"
              >
                更换
              </button>
              <button type="button" onClick={clearPlaylist} className="glass-button px-3 py-1.5 text-[11px]">
                默认
              </button>
            </div>
          </div>
          <iframe
            title="自定义网易云播放器"
            src={iframeSrc}
            frameBorder="0"
            allow="autoplay; encrypted-media"
            className="w-full rounded-xl border border-white/15 bg-black/50"
            style={{ height: playerHeight + 20 }}
          />
          <p className="text-center text-[10px] text-white/45">点击播放器内的按钮即可播放 / 切换下一首</p>
        </>
      ) : (
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggle}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 transition-colors hover:bg-white/20"
            aria-label={playing ? '暂停' : '播放'}
          >
            <SnowflakeIcon spinning={playing} />
          </button>

          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.22em] text-white">{statusText}</span>
            <div className="hide-scrollbar mt-1 w-[220px] overflow-hidden">
              <div className={`flex whitespace-nowrap ${playing ? 'animate-marquee' : ''}`}>
                {/* 两个相同副本 + 末尾留间距，translateX(-50%) 正好移动一个副本宽度，无缝循环 */}
                <span className="shrink-0 pr-8 text-sm text-white text-glow-ice">{title}</span>
                <span className="shrink-0 pr-8 text-sm text-white text-glow-ice">{title}</span>
              </div>
            </div>
          </div>

          {/* 呼吸灯 */}
          <span
            className={`ml-1 h-2.5 w-2.5 rounded-full transition-all duration-700 ${
              playing ? 'animate-pulse bg-christmas-gold shadow-[0_0_14px_4px_rgba(245,197,66,0.7)]' : 'bg-white/25'
            }`}
          />

          <button
            type="button"
            onClick={() => setPlaylistOpen(true)}
            className="glass-button px-3 py-1.5 text-[11px]"
          >
            歌单
          </button>
        </div>
      )}

      {playlistOpen && (
        <div className="rounded-xl border border-white/15 bg-black/40 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-white">自定义歌单</span>
            <button
              type="button"
              onClick={() => setPlaylistOpen(false)}
              className="text-sm leading-none text-white hover:text-christmas-gold"
              aria-label="关闭"
            >
              ×
            </button>
          </div>
          <input
            value={playlistInput}
            onChange={(e) => setPlaylistInput(e.target.value)}
            placeholder="粘贴网易云歌单 / 歌曲链接或数字 ID"
            className="mt-2 w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white outline-none placeholder:text-white focus:border-white/50"
          />
          {playlistError && <p className="mt-1 text-[10px] text-rose-300">{playlistError}</p>}
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={applyPlaylist} className="glass-button px-3 py-1.5 text-xs">
              载入
            </button>
            <button type="button" onClick={clearPlaylist} className="glass-button px-3 py-1.5 text-xs">
              恢复默认
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-white/45">
            支持 music.163.com/playlist?id=... 与 /song?id=...，也可直接填数字 ID
          </p>
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------------------
 * 左上角状态与操作指引
 * ------------------------------------------------------------------------- */
const HINTS = {
  [PHASES.TREE]: ['悬停树体：水波斥力', '五指张开：炸开星云'],
  [PHASES.BLOOMING]: ['粒子正在向星云扩散…'],
  [PHASES.NEBULA]: [
    '张开滑动：翻页/换图',
    '点击照片：相机聚焦',
    '捏合：放大/缩小',
    '握拳：收缩复原',
  ],
  [PHASES.COLLAPSING]: ['星云正在收缩回圣诞树…'],
}

const PHASE_LABEL = {
  [PHASES.TREE]: '圣诞树形态',
  [PHASES.BLOOMING]: '炸开过渡',
  [PHASES.NEBULA]: '星云 / 照片墙',
  [PHASES.COLLAPSING]: '收缩复原',
}

function StatusPanel() {
  const phase = useStore((s) => s.phase)
  const gesture = useStore((s) => s.gesture)
  const handPresent = useStore((s) => s.handPresent)
  const focusedPhoto = useStore((s) => s.focusedPhoto)

  const gestureText =
    gesture === GESTURES.OPEN_PALM
      ? 'OPEN PALM'
      : gesture === GESTURES.CLOSED_FIST
        ? 'CLOSED FIST'
        : gesture === GESTURES.PINCH
          ? 'PINCH'
          : handPresent
            ? 'DETECTING'
            : 'NONE'

  return (
    <div className="glass-panel pointer-events-auto w-[448px] px-4 py-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.24em] text-white">Current Phase</span>
        <span className="text-[11px] font-semibold text-christmas-gold">{PHASE_LABEL[phase]}</span>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-[0.24em] text-white">Gesture</span>
        <span
          className={`text-[11px] font-semibold ${
            gesture === GESTURES.NONE ? 'text-white' : 'text-christmas-ice text-glow-ice'
          }`}
        >
          {gestureText}
        </span>
      </div>

      {focusedPhoto !== null && <div className="mt-2 text-[11px] text-white">已聚焦照片 #{focusedPhoto + 1}</div>}

      <ul className="mt-3 space-y-2 border-t border-white/10 pt-2">
        {(HINTS[phase] || []).map((hint) => (
          <li key={hint} className="flex items-start gap-3 text-[22px] font-bold leading-snug text-white">
            <span className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-christmas-gold/80" />
            {hint}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------------------------------------------------------------------------
 * 主标题
 * ------------------------------------------------------------------------- */
function Title() {
  const phase = useStore((s) => s.phase)
  const exploded = phase === PHASES.NEBULA

  return (
    <div
      className={`pointer-events-none absolute left-1/2 top-[16%] -translate-x-1/2 select-none text-center transition-all duration-[1600ms] ease-out ${
        exploded ? 'scale-[0.62] opacity-80' : 'scale-100 opacity-100'
      }`}
      style={{ top: exploded ? '8%' : '16%' }}
    >
      <h1 className="font-cursive text-[clamp(3rem,9vw,8.5rem)] leading-none text-[#ffe6a3] text-glow-gold">
        Merry Christmas
      </h1>
      <p className="mt-2 text-[11px] uppercase tracking-[0.5em] text-white">
        Interactive WebGL Experience
      </p>
    </div>
  )
}

/* ---------------------------------------------------------------------------
 * 照片管理面板
 * ------------------------------------------------------------------------- */
function PhotoPanel() {
  const photoCount = useStore((s) => s.photoSrcs.length)
  const replaceMode = useStore((s) => s.replaceMode)
  const toggleReplaceMode = useStore((s) => s.toggleReplaceMode)
  const clearPhotos = useStore((s) => s.clearPhotos)
  const restoreDefaultPhotos = useStore((s) => s.restoreDefaultPhotos)

  return (
    <div className="glass-panel pointer-events-auto w-[448px] px-4 py-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-white">Photo Wall</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={toggleReplaceMode}
          className={`glass-button px-8 py-4 text-[18px] font-bold ${
            replaceMode
              ? 'border-christmas-gold/80 bg-christmas-gold/20 text-christmas-gold hover:text-christmas-gold'
              : ''
          }`}
        >
          {replaceMode ? '退出更换模式' : '更换照片模式'}
        </button>
        <button type="button" onClick={clearPhotos} className="glass-button px-8 py-4 text-[18px] font-bold">
          清除全部
        </button>
        <button type="button" onClick={restoreDefaultPhotos} className="glass-button px-8 py-4 text-[18px] font-bold">
          恢复默认
        </button>
      </div>

      <p className="mt-2 text-[13px] font-light leading-relaxed text-white/45">
        {replaceMode
          ? '更换模式已开启：直接点击任意一张照片即可换图'
          : photoCount === 0
            ? '照片已清空，点击「恢复默认」可还原'
            : '开启更换模式后，点击照片可替换为本地图片'}
      </p>
    </div>
  )
}

/* ---------------------------------------------------------------------------
 * 2D 界面层
 * ------------------------------------------------------------------------- */
export default function UI() {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <Title />

      <div className="absolute left-5 top-5 flex flex-col gap-3">
        <StatusPanel />
        <PhotoPanel />
      </div>

      <div className="absolute right-5 top-5">
        <HandTracker />
      </div>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
        <MusicPlayer />
      </div>
    </div>
  )
}

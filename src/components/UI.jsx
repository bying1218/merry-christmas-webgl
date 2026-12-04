import React, { useEffect, useRef, useState } from 'react'
import { PHASES, useStore } from '../store'
import { BGM, captionOf } from '../assets'
import Postcard from './Postcard'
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

function PhotoTools() {
  const { replaceMode, toggleReplaceMode, clearPhotos, restoreDefaultPhotos } = useStore()
  return <details className="album-tools">
    <summary className="utility-button">管理相册</summary>
    <div className="tool-menu">
      <button onClick={toggleReplaceMode}>{replaceMode ? '结束更换' : '更换照片'}</button>
      <button onClick={restoreDefaultPhotos}>恢复默认照片</button>
      <button onClick={clearPhotos}>清空相册</button>
    </div>
  </details>
}

export default function UI() {
  const { phase, memory, openStar, requestBloom, requestCollapse, focusedPhoto,
    photoSrcs, setFocusedPhoto, stepFocus, replaceMode, restoreDefaultPhotos,
    cameraEnabled, postcardOpen } = useStore()
  const tree = phase === PHASES.TREE
  const album = phase === PHASES.NEBULA
  const selected = focusedPhoto !== null
  const hasPhotos = photoSrcs.length > 0
  const [musicOpen, setMusicOpen] = useState(false)
  const message = tree ? (memory ? '你的照片，已经挂在树顶。' : '把今年最想留下的一天，挂在树上。')
    : album ? (replaceMode ? '点一张相框，换上自己的照片。' : selected ? captionOf(photoSrcs[focusedPhoto])
      : hasPhotos ? '选一张今年想留下的照片。' : '相册空了，可以恢复默认照片。')
    : phase === PHASES.BLOOMING ? '相册正在展开…' : '星光正在归拢…'
  return <div className="experience-ui">
    <div className="utility-left">{album && <PhotoTools />}</div>
    <div className="utility-right"><HandTracker /></div>
    <header className={'scene-title' + (album ? ' album-title' : '')}>
      <h1 className="font-cursive">Merry Christmas</h1>
    </header>
    <section className="scene-actions" aria-label="场景操作">
      <p className={selected ? 'print-caption' : 'invitation'} aria-live="polite">{message}</p>
      {tree && <div className="action-row">
        <button className="primary-action" onClick={openStar}>{memory ? '查看明信片' : '点亮星星，打开相册'}</button>
        {memory && <button className="quiet-action" onClick={requestBloom}>再选一张</button>}
      </div>}
      {album && <div className="action-row">
        {hasPhotos && !replaceMode && <>
          {selected && <button className="round-action" aria-label="上一张照片" onClick={() => stepFocus(-1)}>‹</button>}
          <button className="primary-action" onClick={selected ? requestCollapse : () => setFocusedPhoto(Math.round(photoSrcs.length / 4) % photoSrcs.length)}>
            {selected ? '把这张挂上树顶' : '挑一张照片'}</button>
          {selected && <button className="round-action" aria-label="下一张照片" onClick={() => stepFocus(1)}>›</button>}
        </>}
        {!hasPhotos && <button className="primary-action" onClick={restoreDefaultPhotos}>恢复默认照片</button>}
        {!selected && <button className="quiet-action" onClick={requestCollapse}>回到树下</button>}
      </div>}
      {cameraEnabled && <small>{tree ? '张开手掌，打开相册' : album ? '张掌左右滑动 · 捏合选片 · 握拳收回' : ''}</small>}
    </section>
    <div className="music-dock">
      <button className="utility-button" aria-expanded={musicOpen} onClick={() => setMusicOpen(!musicOpen)}>{musicOpen ? '收起配乐' : '♪　配乐'}</button>
      <div hidden={!musicOpen}><MusicPlayer /></div>
    </div>
    {postcardOpen && memory && <Postcard />}
  </div>
}

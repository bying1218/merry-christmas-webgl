import React, { useCallback, useEffect, useRef, useState } from 'react'
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { GESTURES, PHASES, useStore } from '../store'

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

const PANEL_W = 232
const PANEL_H = 174

const FINGER_TIPS = [8, 12, 16, 20]
const FINGER_PIPS = [6, 10, 14, 18]

/** 聚焦状态下切换照片所需的累积横向摆动量（归一化坐标） */
const SWIPE_STEP = 0.055

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
]

/** 判断手势：图像坐标中 y 向下，指尖 y 小于指节 y 表示伸展 */
function classifyGesture(landmarks) {
  // 先判断捏合：拇指尖(4) 与 食指尖(8) 的距离
  // 以 手腕(0)->中指根(9) 作为手部尺度参考，避免远近影响
  const handSize = Math.hypot(landmarks[0].x - landmarks[9].x, landmarks[0].y - landmarks[9].y)
  const pinchDist = Math.hypot(landmarks[4].x - landmarks[8].x, landmarks[4].y - landmarks[8].y)
  if (handSize > 0 && pinchDist < handSize * 0.4) return GESTURES.PINCH

  let extended = 0
  let folded = 0
  for (let i = 0; i < FINGER_TIPS.length; i++) {
    const tip = landmarks[FINGER_TIPS[i]]
    const pip = landmarks[FINGER_PIPS[i]]
    if (tip.y < pip.y - 0.02) extended++
    else if (tip.y > pip.y + 0.02) folded++
  }
  if (extended >= 4) return GESTURES.OPEN_PALM
  if (folded >= 4) return GESTURES.CLOSED_FIST
  return GESTURES.OTHER
}

export default function HandTracker() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const landmarkerRef = useRef(null)
  const streamRef = useRef(null)
  const rafRef = useRef(0)
  const lastVideoTimeRef = useRef(-1)
  const mirroredRef = useRef(true)

  const lastGestureRef = useRef(GESTURES.NONE)
  const candidateRef = useRef({ g: GESTURES.NONE, count: 0 })
  const handXRef = useRef(null)
  const swipeAccRef = useRef(0)

  const [status, setStatus] = useState('idle') // idle | loading | active | error
  const [errorMsg, setErrorMsg] = useState('')

  const cameraEnabled = useStore((s) => s.cameraEnabled)
  const toggleCamera = useStore((s) => s.toggleCamera)

  /* -------------------------------- 画骨架 -------------------------------- */
  const drawLandmarks = useCallback((landmarks) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!landmarks) return

    const toXY = (p) => [
      (mirroredRef.current ? 1 - p.x : p.x) * canvas.width,
      p.y * canvas.height,
    ]

    ctx.strokeStyle = 'rgba(120, 220, 255, 0.85)'
    ctx.lineWidth = 2
    HAND_CONNECTIONS.forEach(([a, b]) => {
      const [ax, ay] = toXY(landmarks[a])
      const [bx, by] = toXY(landmarks[b])
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.stroke()
    })

    ctx.fillStyle = 'rgba(255, 214, 120, 0.95)'
    landmarks.forEach((p) => {
      const [x, y] = toXY(p)
      ctx.beginPath()
      ctx.arc(x, y, 2.6, 0, Math.PI * 2)
      ctx.fill()
    })
  }, [])

  /* ------------------------------ 手势 -> 场景 ------------------------------ */
  const handleResult = useCallback(
    (result) => {
      const store = useStore.getState()
      const landmarks = result?.landmarks?.[0]

      if (!landmarks) {
        store.setHandPresent(false)
        handXRef.current = null
        swipeAccRef.current = 0
        candidateRef.current = { g: GESTURES.NONE, count: 0 }
        lastGestureRef.current = GESTURES.NONE
        store.setGesture(GESTURES.NONE)
        drawLandmarks(null)
        return
      }

      store.setHandPresent(true)
      drawLandmarks(landmarks)

      const g = classifyGesture(landmarks)

      // 连续 3 帧一致才认为手势稳定，避免抖动误触
      if (g === candidateRef.current.g) candidateRef.current.count += 1
      else candidateRef.current = { g, count: 1 }

      if (candidateRef.current.count >= 3 && lastGestureRef.current !== g) {
        lastGestureRef.current = g
        store.setGesture(g)

        if (g === GESTURES.OPEN_PALM && store.phase === PHASES.TREE) {
          store.requestBloom()
        }
        if (g === GESTURES.CLOSED_FIST && store.phase === PHASES.NEBULA) {
          store.requestCollapse()
        }
      }

      // 星云阶段：五指张开左右滑动
      //  - 未聚焦：翻转照片环
      //  - 已聚焦：左右摆动手掌切换聚焦的照片
      if (g === GESTURES.OPEN_PALM && store.phase === PHASES.NEBULA) {
        const x = 1 - landmarks[0].x // 前置摄像头镜像
        if (handXRef.current !== null) {
          const dx = x - handXRef.current
          if (Math.abs(dx) > 0.002 && Math.abs(dx) < 0.25) {
            if (store.focusedPhoto !== null) {
              // 累积摆动量，超过阈值才切换一张，避免快速抖动连续跳多张
              swipeAccRef.current += dx
              if (swipeAccRef.current > SWIPE_STEP) {
                store.stepFocus(1)
                swipeAccRef.current = 0
              } else if (swipeAccRef.current < -SWIPE_STEP) {
                store.stepFocus(-1)
                swipeAccRef.current = 0
              }
            } else {
              store.nudgeRing(dx * 9)
            }
          }
        }
        handXRef.current = x
      } else {
        handXRef.current = null
        swipeAccRef.current = 0
      }
    },
    [drawLandmarks]
  )

  /* ------------------------------- 检测循环 ------------------------------- */
  const startLoop = useCallback(() => {
    const loop = () => {
      const video = videoRef.current
      const landmarker = landmarkerRef.current
      if (video && landmarker && video.readyState >= 2) {
        const now = performance.now()
        if (video.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = video.currentTime
          try {
            const result = landmarker.detectForVideo(video, now)
            handleResult(result)
          } catch (e) {
            /* 单帧异常忽略 */
          }
        }
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
  }, [handleResult])

  const stopEverything = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
    if (landmarkerRef.current) {
      try {
        landmarkerRef.current.close()
      } catch (e) {
        /* noop */
      }
      landmarkerRef.current = null
    }
    const store = useStore.getState()
    store.setHandPresent(false)
    store.setGesture(GESTURES.NONE)
    lastGestureRef.current = GESTURES.NONE
    candidateRef.current = { g: GESTURES.NONE, count: 0 }
    handXRef.current = null
    swipeAccRef.current = 0
    drawLandmarks(null)
    setStatus((s) => (s === 'error' ? 'error' : 'idle'))
  }, [drawLandmarks])

  const startCamera = useCallback(async (signal) => {
    try {
      setStatus('loading')
      setErrorMsg('')

      // 1. 摄像头
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      })
      if (signal.aborted) { stream.getTracks().forEach((track) => track.stop()); return }
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }

      // 2. MediaPipe HandLandmarker
      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(WASM_BASE)
        if (signal.aborted) return
        const detector = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        })
        if (signal.aborted) { detector.close(); return }
        landmarkerRef.current = detector
      }

      if (signal.aborted) return
      setStatus('active')
      startLoop()
    } catch (err) {
      if (signal.aborted) return
      console.error('[HandTracker] 启动失败:', err)
      setErrorMsg(err?.message || '摄像头或手势模型初始化失败')
      setStatus('error')
      stopEverything()
    }
  }, [startLoop, stopEverything])

  useEffect(() => {
    const controller = new AbortController()
    if (cameraEnabled) startCamera(controller.signal)
    else stopEverything()
    return () => { controller.abort(); stopEverything() }
  }, [cameraEnabled, startCamera, stopEverything])

  const gesture = useStore((s) => s.gesture)
  const handPresent = useStore((s) => s.handPresent)

  const gestureLabel =
    gesture === GESTURES.OPEN_PALM
      ? '五指张开'
      : gesture === GESTURES.CLOSED_FIST
        ? '握拳'
        : gesture === GESTURES.PINCH
          ? '捏合'
          : handPresent
            ? '识别中…'
            : '未检测到手'

  if (!cameraEnabled) return (
    <button className="utility-button" type="button" onClick={toggleCamera}>开启手势</button>
  )

  return (
    <div className="glass-panel pointer-events-auto w-[256px] overflow-hidden p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              status === 'active' ? 'animate-pulse bg-emerald-400' : status === 'error' ? 'bg-rose-500' : 'bg-white/40'
            }`}
          />
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">Hand Tracker</span>
        </div>
        <span className="text-[10px] text-white">{gestureLabel}</span>
      </div>

      <div
        className="relative overflow-hidden rounded-xl border border-white/10 bg-black/60"
        style={{ width: PANEL_W, height: PANEL_H }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover"
          style={{ transform: 'scaleX(-1)' }}
        />
        <canvas ref={canvasRef} width={PANEL_W} height={PANEL_H} className="absolute inset-0 h-full w-full" />

        {status !== 'active' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/70 px-4 text-center">
            <span className="text-[11px] text-white">
              {status === 'loading' ? '正在加载手势模型…' : status === 'error' ? '初始化失败' : '摄像头未开启'}
            </span>
            {status === 'error' && <span className="text-[10px] leading-tight text-rose-300/90">{errorMsg}</span>}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={toggleCamera}
        className="glass-button mt-3 w-full"
      >
        {cameraEnabled ? '关闭手势' : 'OPEN CAMERA'}
      </button>
    </div>
  )
}

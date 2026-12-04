import { create } from 'zustand'
import { DEFAULT_PHOTOS, captionOf } from './assets'

/** 场景四大阶段 */
export const PHASES = {
  TREE: 'tree', // 圣诞树形态
  BLOOMING: 'blooming', // 炸开过渡（过渡态）
  NEBULA: 'nebula', // 星云 / 照片墙形态
  COLLAPSING: 'collapsing', // 收缩复原（过渡态）
}

/** 手势状态 */
export const GESTURES = {
  NONE: 'none',
  OPEN_PALM: 'open_palm',
  CLOSED_FIST: 'closed_fist',
  PINCH: 'pinch', // 拇指+食指捏合：放大查看照片细节
  OTHER: 'other',
}

export const useStore = create((set, get) => ({
  /* ------------------------ 阶段与手势 ------------------------ */
  phase: PHASES.TREE,
  gesture: GESTURES.NONE,
  handPresent: false,

  setPhase: (phase) => set({ phase }),
  setGesture: (gesture) => set({ gesture }),
  setHandPresent: (handPresent) => set({ handPresent }),

  memory: null,
  flyingIndex: null,
  postcardOpen: false,
  openStar: () => {
    const state = get()
    if (state.phase !== PHASES.TREE) return
    if (state.memory) set({ postcardOpen: true })
    else state.requestBloom()
  },
  closePostcard: () => set({ postcardOpen: false }),

  /** 五指张开 -> 炸开（仅树形态下有效） */
  requestBloom: () => {
    if (get().phase === PHASES.TREE) set({ phase: PHASES.BLOOMING, postcardOpen: false })
  },

  /** 握拳 -> 收缩复原（仅星云形态下有效） */
  requestCollapse: () => {
    const { phase, focusedPhoto, photoSrcs, memory } = get()
    if (phase !== PHASES.NEBULA) return
    const src = photoSrcs[focusedPhoto]
    if (src && memory?.src !== src && !photoSrcs.includes(memory?.src)) revokeObjectUrl(memory?.src)
    set({
      phase: PHASES.COLLAPSING,
      memory: src ? { src, index: focusedPhoto, caption: captionOf(src) } : memory,
      flyingIndex: src ? focusedPhoto : null,
      focusedPhoto: null, zoomDetail: false, replaceMode: false,
    })
  },

  /* ------------------------ 摄像头 ------------------------ */
  cameraEnabled: false,
  setCameraEnabled: (cameraEnabled) => set({ cameraEnabled }),
  toggleCamera: () => set((s) => ({ cameraEnabled: !s.cameraEnabled })),

  /* ------------------------ 照片环 ------------------------ */
  ringRotation: 0, // 累积弧度，由手势滑动 / 拖拽驱动
  ringVelocity: 0, // 惯性旋转速度
  focusedPhoto: null, // 当前聚焦的照片索引，null 表示未聚焦
  zoomDetail: false, // true: 拉近到更近的距离查看细节（捏合手势触发）

  nudgeRing: (delta) => set((s) => ({ ringRotation: s.ringRotation + delta })),
  setRingVelocity: (ringVelocity) => set({ ringVelocity }),
  setFocusedPhoto: (focusedPhoto) => {
    if (get().phase === PHASES.NEBULA) set({ focusedPhoto, zoomDetail: false })
  },
  /** 捏合手势：聚焦到指定照片并拉近查看细节 */
  focusPhotoDetail: (focusedPhoto) => set({ focusedPhoto, zoomDetail: true }),
  /** 聚焦状态下左右摆动手掌：切换到相邻照片（保留当前缩放状态） */
  stepFocus: (delta) =>
    set((s) => {
      const n = s.photoSrcs.length
      if (s.focusedPhoto === null || n === 0) return {}
      return { focusedPhoto: (((s.focusedPhoto + delta) % n) + n) % n }
    }),
  clearFocus: () => set({ focusedPhoto: null, zoomDetail: false }),

  /* ------------------------ 照片素材管理 ------------------------ */
  photoSrcs: [...DEFAULT_PHOTOS], // 当前照片墙的照片地址（webpack 资源地址或 blob: 地址）
  replaceMode: false, // 更换照片模式：开启后点击任意照片可替换

  toggleReplaceMode: () => set((s) => ({ replaceMode: !s.replaceMode })),
  setReplaceMode: (replaceMode) => set({ replaceMode }),

  /** 清空照片墙 */
  clearPhotos: () =>
    set((s) => {
      s.photoSrcs.filter((src) => src !== s.memory?.src).forEach(revokeObjectUrl)
      return { photoSrcs: [], focusedPhoto: null }
    }),

  /** 恢复为 src/photos/ 下的默认照片 */
  restoreDefaultPhotos: () =>
    set((s) => {
      s.photoSrcs.filter((src) => src !== s.memory?.src).forEach(revokeObjectUrl)
      return { photoSrcs: [...DEFAULT_PHOTOS], focusedPhoto: null }
    }),

  /** 用新的图片地址替换第 index 张照片 */
  replacePhoto: (index, src) =>
    set((s) => {
      if (index < 0 || index >= s.photoSrcs.length) return {}
      const next = s.photoSrcs.slice()
      if (next[index] !== s.memory?.src) revokeObjectUrl(next[index])
      next[index] = src
      return { photoSrcs: next }
    }),
}))

/** blob: 地址要及时释放，否则会在内存里堆积 */
function revokeObjectUrl(src) {
  if (typeof src === 'string' && src.startsWith('blob:')) URL.revokeObjectURL(src)
}

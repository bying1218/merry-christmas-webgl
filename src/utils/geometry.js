import * as THREE from 'three'

/* ---------------------------------------------------------------------------
 * 基础数学
 * ------------------------------------------------------------------------- */

export const clamp = (v, min, max) => Math.min(Math.max(v, min), max)

export const lerp = (a, b, t) => a + (b - a) * t

export const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

export const randRange = (min, max) => min + Math.random() * (max - min)

/* ---------------------------------------------------------------------------
 * 圆锥（圣诞树）点云
 *   - 顶部为锥尖（+y），底部为圆盘（-y），整体以原点为中心
 *   - 底部粒子更密集，形成自然的有重量感的树形
 * ------------------------------------------------------------------------- */

/**
 * @param {number} count  粒子数量
 * @param {number} radius 底部半径
 * @param {number} height 高度
 * @returns {Float32Array} 长度为 count*3 的位置数组
 */
export function generateConePoints(count, radius, height) {
  const positions = new Float32Array(count * 3)
  const halfH = height / 2

  for (let i = 0; i < count; i++) {
    // t: 0 = 底部, 1 = 锥尖；^1.35 让底部更密集
    const t = Math.pow(Math.random(), 1.35)
    const y = -halfH + t * height
    const ringRadius = radius * (1 - t)

    // 靠近外壳分布（shell），保留少量内部体积，避免看起来像空壳
    const shellFactor = 1 - Math.pow(Math.random(), 3) * 0.35
    const r = ringRadius * shellFactor
    const angle = Math.random() * Math.PI * 2

    const i3 = i * 3
    positions[i3] = Math.cos(angle) * r
    positions[i3 + 1] = y
    positions[i3 + 2] = Math.sin(angle) * r
  }
  return positions
}

/* ---------------------------------------------------------------------------
 * 螺旋分布（装饰球）
 * ------------------------------------------------------------------------- */

/**
 * 沿圆锥表面生成螺旋分布的装饰点
 * @returns {Array<{position: [number,number,number], t: number}>}
 */
export function generateSpiralPoints(count, radius, height, turns = 9) {
  const points = []
  const halfH = height / 2

  for (let i = 0; i < count; i++) {
    const t = i / Math.max(count - 1, 1) // 0 -> 1，从底部到顶部
    const y = -halfH + t * height
    const ringRadius = radius * (1 - t) * 1.02
    // 加入轻微抖动，避免过于机械
    const jitter = randRange(-0.04, 0.04)
    const angle = t * turns * Math.PI * 2 + jitter
    const r = ringRadius * randRange(0.9, 1.02)

    points.push({
      t,
      position: [Math.cos(angle) * r, y + randRange(-0.05, 0.05), Math.sin(angle) * r],
    })
  }
  return points
}

/* ---------------------------------------------------------------------------
 * 环形星云点云
 * ------------------------------------------------------------------------- */

/**
 * 生成一个环绕的环状云团（用于 nebula 阶段）
 * @param {number} count
 * @param {number} radius  主环半径
 * @param {number} spread  环的厚度（径向 / 纵向）
 */
export function generateRingPoints(count, radius, spread) {
  const positions = new Float32Array(count * 3)

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const r = radius + (Math.random() - 0.5) * spread
    // 纵向呈高斯式收束，越靠外越薄
    const vertical = (Math.random() - 0.5) * spread * 0.75
    const i3 = i * 3
    positions[i3] = Math.cos(angle) * r
    positions[i3 + 1] = vertical
    positions[i3 + 2] = Math.sin(angle) * r
  }
  return positions
}

/**
 * 生成球壳点云（用于漂浮雪花的随机基准位置）
 */
export function generateSpherePoints(count, radius, thickness = 0.15) {
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const u = Math.random()
    const v = Math.random()
    const theta = 2 * Math.PI * u
    const phi = Math.acos(2 * v - 1)
    const r = radius * (1 - Math.random() * thickness)
    const i3 = i * 3
    positions[i3] = r * Math.sin(phi) * Math.cos(theta)
    positions[i3 + 1] = r * Math.cos(phi)
    positions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta)
  }
  return positions
}

/**
 * 计算两组点之间的“水面涟漪”斥力位移
 * 距离越近斥力越强，超出影响半径则为 0
 *
 * @param {THREE.Vector3} point  当前粒子世界坐标
 * @param {THREE.Vector3} center 涟漪中心（鼠标/手指投射点）
 * @param {number} radius        影响半径
 * @param {number} strength      斥力强度
 * @param {THREE.Vector3} out    输出方向（会被复用避免 GC）
 * @returns {number} 沿 out 方向的位移量
 */
export function rippleDisplacement(point, center, radius, strength, out) {
  out.subVectors(point, center)
  const dist = out.length()
  if (dist > radius || dist === 0) return 0

  out.multiplyScalar(1 / dist) // 归一化
  // 二次衰减：中心最强，边缘平滑归零
  const falloff = 1 - dist / radius
  return falloff * falloff * strength
}

/**
 * 照片环半径随照片数量自适应：
 * 照片少时收拢、照片多时展开，保证每张拍立得之间的间距观感稳定。
 * PhotoRing（渲染）与 CameraRig（相机聚焦）必须使用同一个半径。
 */
export function photoRingRadius(count) {
  if (!count || count <= 0) return 0
  return clamp(count * 0.6, 7.5, 15)
}

/** 便捷函数：把 Float32Array 转成 THREE.Vector3 数组（调试 / 少量点用） */
export function toVectorArray(positions) {
  const out = []
  for (let i = 0; i < positions.length; i += 3) {
    out.push(new THREE.Vector3(positions[i], positions[i + 1], positions[i + 2]))
  }
  return out
}

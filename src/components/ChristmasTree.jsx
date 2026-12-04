import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  forwardRef,
  useImperativeHandle,
} from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Html, Line } from '@react-three/drei'
import { previewOf } from '../assets'
import gsap from 'gsap'
import { PHASES, GESTURES, useStore } from '../store'
import {
  clamp,
  lerp,
  smoothstep,
  generateConePoints,
  generateRingPoints,
  generateSpiralPoints,
  generateSpherePoints,
  rippleDisplacement,
  photoRingRadius,
} from '../utils/geometry'

/* ===========================================================================
 * 常量
 * ========================================================================= */

// Keep gesture transitions on wall-clock time, including devices rendering below 2 fps.
gsap.ticker.lagSmoothing(0)

const PARTICLE_COUNT = 5200
const TREE_RADIUS = 3.2
const TREE_HEIGHT = 8.4

const ORNAMENT_COUNT = 140
const ORNAMENT_SIZE = 0.26

const SNOW_COUNT = 160

const RING_RADIUS = 14
const RING_SPREAD = 6

const RIPPLE_RADIUS = 2.6 // 涟漪影响半径
const RIPPLE_STRENGTH = 1.1 // 涟漪最大位移

const AUTO_SPIN = 0.06 // 星云阶段自动旋转速度（弧度/秒）

/** 5 种 PBR 装饰球材质 */
const ORNAMENT_PALETTE = [
  { name: '复古金', color: '#c9a227', metalness: 1.0, roughness: 0.18, emissive: '#3d2b04' },
  { name: '酒红', color: '#7b1e2b', metalness: 0.85, roughness: 0.25, emissive: '#260509' },
  { name: '灰蓝', color: '#6b7f9e', metalness: 0.9, roughness: 0.22, emissive: '#0b1426' },
  { name: '玫瑰粉', color: '#d98c9c', metalness: 0.8, roughness: 0.3, emissive: '#371019' },
  { name: '香槟色', color: '#e6d2a8', metalness: 1.0, roughness: 0.15, emissive: '#3f3419' },
]

/** 粒子绿色系（低饱和到高饱和的渐变，让树体更有体积感） */
const LEAF_COLORS = ['#0f4a24', '#14602e', '#1f7a3d', '#2f9e52', '#43b86a']
const LEAF_WEIGHTS = [0.3, 0.28, 0.24, 0.13, 0.05]

const pickLeafColor = () => {
  const r = Math.random()
  let acc = 0
  for (let i = 0; i < LEAF_WEIGHTS.length; i++) {
    acc += LEAF_WEIGHTS[i]
    if (r <= acc) return LEAF_COLORS[i]
  }
  return LEAF_COLORS[0]
}

/* ===========================================================================
 * 粒子树 / 星云点云
 * ========================================================================= */

function ParticleField({ progress, ripple }) {
  const meshRef = useRef()

  const tree = useMemo(() => generateConePoints(PARTICLE_COUNT, TREE_RADIUS, TREE_HEIGHT), [])
  const nebula = useMemo(() => generateRingPoints(PARTICLE_COUNT, RING_RADIUS, RING_SPREAD), [])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tmpPoint = useMemo(() => new THREE.Vector3(), [])
  const tmpDir = useMemo(() => new THREE.Vector3(), [])
  const scaleV = useMemo(() => new THREE.Vector3(), [])

  // 只在挂载时写一次实例颜色
  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const color = new THREE.Color()
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      color.set(pickLeafColor())
      mesh.setColorAt(i, color)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  useFrame((_, delta) => {
    const mesh = meshRef.current
    if (!mesh) return

    const p = progress.current.value
    const strength = ripple.current.strength
    const target = ripple.current.target

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3
      const tx = lerp(tree[i3], nebula[i3], p)
      const ty = lerp(tree[i3 + 1], nebula[i3 + 1], p)
      const tz = lerp(tree[i3 + 2], nebula[i3 + 2], p)

      // 星云阶段轻微上下浮动
      const wobble = Math.sin(performance.now() * 0.0006 + i * 0.35) * 0.12 * p

      let dx = tx
      let dy = ty + wobble
      let dz = tz

      // 水波纹斥力
      if (strength > 0.001) {
        tmpPoint.set(tx, ty, tz)
        const disp = rippleDisplacement(tmpPoint, target, RIPPLE_RADIUS, strength, tmpDir)
        if (disp !== 0) {
          dx += tmpDir.x * disp
          dy += tmpDir.y * disp * 0.6
          dz += tmpDir.z * disp
        }
      }

      dummy.position.set(dx, dy, dz)
      const s = 1 - p * 0.45
      scaleV.set(s, s, s)
      dummy.scale.copy(scaleV)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[null, null, PARTICLE_COUNT]} castShadow={false} receiveShadow={false}>
      <icosahedronGeometry args={[0.075, 0]} />
      <meshStandardMaterial
        color="#ffffff"
        emissiveIntensity={0.35}
        emissive="#0e3a1f"
        roughness={0.45}
        metalness={0.15}
      />
    </instancedMesh>
  )
}

/* ===========================================================================
 * 装饰球（5 种 PBR 材质）
 * ========================================================================= */

function Ornaments({ progress, ripple }) {
  const refs = useRef([])

  const data = useMemo(() => {
    const spiral = generateSpiralPoints(ORNAMENT_COUNT, TREE_RADIUS, TREE_HEIGHT, 11)
    const nebula = generateRingPoints(ORNAMENT_COUNT, RING_RADIUS + 1.4, RING_SPREAD * 0.9)
    const groups = ORNAMENT_PALETTE.map(() => [])
    spiral.forEach((pt, i) => groups[i % ORNAMENT_PALETTE.length].push(i))
    return { spiral, nebula, groups }
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tmpPoint = useMemo(() => new THREE.Vector3(), [])
  const tmpDir = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, delta) => {
    const p = progress.current.value
    const strength = ripple.current.strength
    const target = ripple.current.target
    const t = state.clock.elapsedTime

    data.groups.forEach((indices, g) => {
      const mesh = refs.current[g]
      if (!mesh) return

      indices.forEach((idx, k) => {
        const i3 = idx * 3
        const tx = lerp(data.spiral[idx].position[0], data.nebula[i3], p)
        const ty = lerp(data.spiral[idx].position[1], data.nebula[i3 + 1], p)
        const tz = lerp(data.spiral[idx].position[2], data.nebula[i3 + 2], p)

        let dx = tx
        let dy = ty
        let dz = tz

        if (strength > 0.001) {
          tmpPoint.set(tx, ty, tz)
          const disp = rippleDisplacement(tmpPoint, target, RIPPLE_RADIUS * 1.1, strength, tmpDir)
          if (disp !== 0) {
            dx += tmpDir.x * disp * 1.2
            dy += tmpDir.y * disp * 0.7
            dz += tmpDir.z * disp * 1.2
          }
        }

        dummy.position.set(dx, dy, dz)
        dummy.rotation.set(t * 0.4 + k, t * 0.55 + k, 0)
        const pulse = 1 + Math.sin(t * 2 + idx) * 0.06
        dummy.scale.setScalar(ORNAMENT_SIZE * pulse * (1 - p * 0.25))
        dummy.updateMatrix()
        mesh.setMatrixAt(k, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    })
  })

  return (
    <group>
      {ORNAMENT_PALETTE.map((mat, g) => (
        <instancedMesh
          key={mat.name}
          ref={(el) => (refs.current[g] = el)}
          args={[null, null, data.groups[g].length]}
        >
          <sphereGeometry args={[1, 24, 24]} />
          <meshStandardMaterial
            color={mat.color}
            metalness={mat.metalness}
            roughness={mat.roughness}
            emissive={mat.emissive}
            emissiveIntensity={0.7}
            toneMapped={false}
          />
        </instancedMesh>
      ))}
    </group>
  )
}

/* ===========================================================================
 * 顶部发光星星
 * ========================================================================= */

function TopStar({ progress }) {
  const { phase, memory, openStar } = useStore((s) => ({ phase: s.phase, memory: s.memory, openStar: s.openStar }))
  const groupRef = useRef()
  const lightRef = useRef()

  useFrame((state) => {
    const p = progress.current.value
    const g = groupRef.current
    if (!g) return
    const t = state.clock.elapsedTime
    // 树顶位置 -> 星云中心上方
    g.position.y = lerp(TREE_HEIGHT / 2 + 0.65, 3.6, p)
    g.rotation.y = t * 0.9
    g.rotation.z = Math.sin(t * 0.6) * 0.12
    const s = lerp(1, 1.5, p) * (1 + Math.sin(t * 3) * 0.08)
    g.scale.setScalar(s)
    if (lightRef.current) lightRef.current.intensity = 22 + Math.sin(t * 3) * 8
  })

  return (
    <>
    {phase === PHASES.TREE && <Html center position={[0, TREE_HEIGHT / 2 + 0.65, 0]} zIndexRange={[5, 4]}>
      <button type="button" onClick={openStar} className={'star-hit' + (memory ? ' keepsake' : '')}
        aria-label={memory ? '查看圣诞明信片' : '点亮星星，打开相册'}>
        {memory && <img src={previewOf(memory.src)} alt="" />}
        <span>{memory ? '查看明信片' : '打开相册'}</span>
      </button>
    </Html>}
    <group ref={groupRef}>
      <mesh>
        <octahedronGeometry args={[0.52, 0]} />
        <meshStandardMaterial
          color="#ffe9a8"
          emissive="#ffcf4d"
          emissiveIntensity={3.2}
          metalness={1}
          roughness={0.1}
          toneMapped={false}
        />
      </mesh>
      <mesh scale={0.55}>
        <sphereGeometry args={[0.5, 16, 16]} />
        <meshBasicMaterial color="#fff6d8" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <pointLight ref={lightRef} color="#ffd98a" intensity={24} distance={14} decay={2} />
    </group>
    </>
  )
}

/* ===========================================================================
 * 漂浮雪片
 * ========================================================================= */

function Snowflakes({ progress }) {
  const meshRef = useRef()
  const base = useMemo(() => generateSpherePoints(SNOW_COUNT, 7.5, 0.35), [])
  const seeds = useMemo(
    () => Array.from({ length: SNOW_COUNT }, () => ({ speed: 0.2 + Math.random() * 0.5, phase: Math.random() * 6.28 })),
    []
  )
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame((state) => {
    const mesh = meshRef.current
    if (!mesh) return
    const t = state.clock.elapsedTime
    const p = progress.current.value

    for (let i = 0; i < SNOW_COUNT; i++) {
      const i3 = i * 3
      const bx = base[i3]
      const by = base[i3 + 1]
      const bz = base[i3 + 2]
      const s = seeds[i]

      // 缓慢漂移 + 上下浮动
      const y = by + Math.sin(t * s.speed + s.phase) * 0.9
      const x = bx + Math.cos(t * s.speed * 0.7 + s.phase) * 0.5
      const z = bz + Math.sin(t * s.speed * 0.6 + s.phase) * 0.5

      dummy.position.set(x, y, z)
      dummy.rotation.set(t * 0.3 + i, t * 0.25 + i, 0)
      const scale = 0.09 * (1 - p * 0.3) * (0.7 + Math.abs(Math.sin(t + s.phase)) * 0.6)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[null, null, SNOW_COUNT]}>
      <octahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        color="#ffffff"
        emissive="#cfe8ff"
        emissiveIntensity={1.6}
        roughness={0.1}
        metalness={0}
        transparent
        opacity={0.9}
        toneMapped={false}
      />
    </instancedMesh>
  )
}

/* ===========================================================================
 * 拍立得照片环
 * ========================================================================= */

const FRAME_W = 1.7
const FRAME_H = 2.15
/** 照片区域上限（始终正向放置，按宽高比缩放进该矩形框内） */
const PHOTO_MAX_W = 1.5
const PHOTO_MAX_H = 1.55

/** 贴图最大边，超出则用 canvas 等比缩小后再上传，避免高分辨率原图撑爆显存 */
const PHOTO_TEX_MAX = 1280

/**
 * 加载照片贴图：
 *  - 先把图片画到 canvas 上等比缩放，再生成 CanvasTexture
 *  - 顺带拿到原始宽高比（用于判断横 / 竖版）
 * 加载失败时 resolve(null)，由调用方降级为纯色占位。
 */
function loadPhotoTexture(url) {
  return new Promise((resolve) => {
    const img = new Image()
    // 仅跨域图片需要 crossOrigin；blob:/相对路径是同源，设了反而可能失败
    if (/^https?:/i.test(url)) img.crossOrigin = 'anonymous'
    img.onload = () => {
      const scale = Math.min(1, PHOTO_TEX_MAX / Math.max(img.width, img.height))
      const w = Math.max(1, Math.round(img.width * scale))
      const h = Math.max(1, Math.round(img.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas.getContext('2d').drawImage(img, 0, 0, w, h)

      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 4
      texture.needsUpdate = true
      // 缩放后宽高比不变，直接沿用原始 img 的宽高比做横竖版判断
      resolve({ texture, aspect: img.width / img.height })
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

/** 弹出系统文件选择器，返回用户选中的图片文件（取消返回 null） */
function pickImageFile() {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.style.display = 'none'
    document.body.appendChild(input)

    const done = (file) => {
      input.remove()
      resolve(file || null)
    }
    input.addEventListener('change', () => done(input.files && input.files[0]))
    // 现代浏览器支持 cancel 事件，用户取消时及时清理
    input.addEventListener('cancel', () => done(null))
    input.click()
  })
}

function usePrintTexture(url) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!url) return
    let released = false
    let loaded
    loadPhotoTexture(url).then((entry) => {
      loaded = entry
      if (released) entry?.texture.dispose()
      else setResult(entry && { ...entry, url })
    })
    return () => { released = true; loaded?.texture.dispose() }
  }, [url])
  return result?.url === url ? result : null
}

function AlbumPrint({ item, progress, focused, replaceMode, flying, onChoose }) {
  const print = useRef()
  const preview = previewOf(item.src)
  const small = usePrintTexture(preview)
  const full = usePrintTexture(focused && preview !== item.src ? item.src : null)
  const picture = full || small
  const aspect = picture?.aspect || 1
  const width = Math.min(PHOTO_MAX_W, PHOTO_MAX_H * aspect)
  const arc = useMemo(() => {
    const start = new THREE.Vector3(...item.position)
    const end = new THREE.Vector3(0, TREE_HEIGHT / 2 + 0.65, 0)
    const bend = start.clone().multiplyScalar(0.72)
    bend.y += 5
    return new THREE.QuadraticBezierCurve3(start, bend, end)
  }, [item])
  useFrame(({ camera }) => {
    const object = print.current
    if (!object) return
    const p = progress.current.value
    object.visible = flying || p > 0.09
    if (flying) {
      arc.getPoint(1 - p, object.position)
      object.lookAt(camera.position)
      object.scale.setScalar(0.18 + p * 0.82)
    } else {
      object.position.fromArray(item.position).multiplyScalar(0.25 + 0.75 * p)
      object.rotation.set(0, item.rotationY, 0)
      object.scale.setScalar(p)
    }
  })
  return <>
    {flying && <Line points={arc.getPoints(40)} color="#eac277" lineWidth={1.35} transparent opacity={0.78} />}
    <group ref={print} onClick={(event) => { if (event.delta < 6) { event.stopPropagation(); onChoose(item.index) } }}>
      <mesh>
        <planeGeometry args={[FRAME_W, FRAME_H]} />
        <meshBasicMaterial color={replaceMode ? '#ffdea2' : '#f5e9d6'} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.14, 0.015]}>
        <planeGeometry args={[width, width / aspect]} />
        <meshBasicMaterial map={picture?.texture || null} color={picture ? 'white' : '#37404c'} toneMapped={false} />
      </mesh>
    </group>
  </>
}

const PhotoRing = forwardRef(function PhotoRing({ progress }, ref) {
  const groupRef = useRef()
  useImperativeHandle(ref, () => groupRef.current, [])

  const photoSrcs = useStore((s) => s.photoSrcs)
  const replaceMode = useStore((s) => s.replaceMode)
  const replacePhoto = useStore((s) => s.replacePhoto)
  const setFocusedPhoto = useStore((s) => s.setFocusedPhoto)

  const phase = useStore((s) => s.phase)
  const focused = useStore((s) => s.focusedPhoto)
  const flying = useStore((s) => s.flyingIndex)
  const count = photoSrcs.length
  const radius = photoRingRadius(count)

  const items = useMemo(
    () =>
      photoSrcs.map((src, i) => {
        const angle = (i / count) * Math.PI * 2
        return {
          src,
          index: i,
          position: [Math.cos(angle) * radius, Math.sin(i * 1.7) * 1.4, Math.sin(angle) * radius],
          // 让相框正面朝环外
          rotationY: Math.PI / 2 - angle,
        }
      }),
    [photoSrcs, count, radius]
  )

  const handleClick = async (index) => {
    if (phase !== PHASES.NEBULA) return
    if (replaceMode) {
      const file = await pickImageFile()
      if (file) replacePhoto(index, URL.createObjectURL(file))
    } else {
      setFocusedPhoto(index)
    }
  }

  useFrame(() => {
    const g = groupRef.current
    if (!g) return
    const p = progress.current.value
    g.visible = (p > 0.04 || phase === PHASES.COLLAPSING) && count > 0
    if (g.visible) {
      const s = 0.55 + 0.45 * smoothstep(0.55, 1, p)
      g.scale.setScalar(phase === PHASES.COLLAPSING ? 1 : s)
    }
  })

  return (
    <group ref={groupRef} visible={false}>
      {phase !== PHASES.TREE && items.map((item) => (
        <AlbumPrint key={item.src + item.index} item={item} progress={progress}
          focused={focused === item.index} replaceMode={replaceMode}
          flying={phase === PHASES.COLLAPSING && flying === item.index}
          onChoose={handleClick} />
      ))}

    </group>
  )
})

/* ===========================================================================
 * 指针 -> 世界坐标（用于涟漪斥力）
 * ========================================================================= */

function usePointerRipple(ripple) {
  const { camera, gl } = useThree()
  const ndc = useRef(new THREE.Vector2(0, 0))
  const inside = useRef(false)
  const raycaster = useMemo(() => new THREE.Raycaster(), [])
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), [])
  const hit = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const el = gl.domElement
    const onMove = (e) => {
      const rect = el.getBoundingClientRect()
      ndc.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      ndc.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      inside.current = true
    }
    const onLeave = () => {
      inside.current = false
    }

    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    el.addEventListener('pointercancel', onLeave)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('pointercancel', onLeave)
    }
  }, [gl])

  // 在渲染循环中做射线投射（相机可能随时移动）
  useFrame((_, delta) => {
    const state = ripple.current
    const targetStrength = inside.current ? 1 : 0
    state.strength += (targetStrength - state.strength) * clamp(delta * 4, 0, 1)

    if (inside.current) {
      raycaster.setFromCamera(ndc.current, camera)
      if (raycaster.ray.intersectPlane(plane, hit)) {
        state.target.copy(hit)
      }
    }
  })
}

/* ===========================================================================
 * 相机聚焦
 * ========================================================================= */

function CameraRig({ focusedPhoto, ringAngleRef, photoCount, zoomDetail }) {
  const { camera, controls } = useThree()
  const busy = useRef(false)

  useEffect(() => {
    const pos = new THREE.Vector3()
    const tgt = new THREE.Vector3()

    if (focusedPhoto === null || focusedPhoto === undefined || photoCount === 0) {
      pos.set(0, 2.4, 26)
      tgt.set(0, 0.5, 0)
    } else {
      const radius = photoRingRadius(photoCount)
      const angle = (focusedPhoto / photoCount) * Math.PI * 2 + ringAngleRef.current
      const px = Math.cos(angle) * radius
      const pz = Math.sin(angle) * radius
      const py = Math.sin(focusedPhoto * 1.7) * 1.4
      const nx = Math.cos(angle)
      const nz = Math.sin(angle)
      // 捏合手势触发 zoomDetail 时站得更近，方便查看照片细节
      const dist = zoomDetail ? 3.4 : 5.4
      pos.set(px + nx * dist, py + 1.1, pz + nz * dist)
      tgt.set(px, py, pz)
    }

    // 已在目标位置则不启动过渡，避免开屏冻结交互
    if (camera.position.distanceToSquared(pos) < 1e-4) return

    busy.current = true
    if (controls) controls.enabled = false

    const lookTarget = controls ? controls.target : new THREE.Vector3()
    gsap.killTweensOf(camera.position)
    gsap.killTweensOf(lookTarget)
    gsap.to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: 1.8, ease: 'power2.inOut' })
    gsap.to(lookTarget, {
      x: tgt.x,
      y: tgt.y,
      z: tgt.z,
      duration: 1.8,
      ease: 'power2.inOut',
      onComplete: () => {
        busy.current = false
        if (controls) {
          controls.enabled = true
          controls.update()
        }
      },
    })
  }, [focusedPhoto, camera, controls, ringAngleRef, photoCount, zoomDetail])

  // 过渡期间 OrbitControls 被禁用，这里手动保持视线朝向
  useFrame(() => {
    if (!busy.current) return
    if (controls) camera.lookAt(controls.target)
    else camera.lookAt(0, 0.5, 0)
  })

  return null
}

/* ===========================================================================
 * 主组件
 * ========================================================================= */

export default function ChristmasTree() {
  const phase = useStore((s) => s.phase)
  const setPhase = useStore((s) => s.setPhase)
  const ringRotation = useStore((s) => s.ringRotation)
  const focusedPhoto = useStore((s) => s.focusedPhoto)
  const zoomDetail = useStore((s) => s.zoomDetail)
  const clearFocus = useStore((s) => s.clearFocus)
  const focusPhotoDetail = useStore((s) => s.focusPhotoDetail)
  const gesture = useStore((s) => s.gesture)
  const photoCount = useStore((s) => s.photoSrcs.length)
  const replaceMode = useStore((s) => s.replaceMode)

  const progress = useRef({ value: 0 })
  const ripple = useRef({ strength: 0, target: new THREE.Vector3(0, 0, 0) })
  const ringAngleRef = useRef(0)
  const prevRingRotation = useRef(ringRotation)
  const ringGroupRef = useRef()
  const prevGestureRef = useRef(gesture)

  usePointerRipple(ripple)

  /* --------------------- 阶段流转（GSAP 过渡动画） --------------------- */
  useEffect(() => {
    const p = progress.current
    if (phase === PHASES.BLOOMING) {
      gsap.killTweensOf(p)
      gsap.to(p, {
        value: 1,
        duration: 2.4,
        ease: 'expo.out',
        onComplete: () => setPhase(PHASES.NEBULA),
      })
    } else if (phase === PHASES.COLLAPSING) {
      clearFocus()
      gsap.killTweensOf(p)
      gsap.to(p, {
        value: 0,
        duration: 2.2,
        ease: 'expo.inOut',
        onComplete: () => setPhase(PHASES.TREE),
      })
    }
  }, [phase, setPhase, clearFocus])

  /* ------------------ 捏合手势：放大查看正前方照片细节 ------------------ */
  useEffect(() => {
    if (gesture === prevGestureRef.current) return
    prevGestureRef.current = gesture
    if (gesture !== GESTURES.PINCH) return
    if (phase !== PHASES.NEBULA || replaceMode || photoCount === 0) return

    // 已聚焦则退出聚焦；否则聚焦正对相机的那张照片
    if (focusedPhoto !== null) {
      clearFocus()
      return
    }
    // 离界面中轴线最近的照片：即世界 z 最大（最靠近相机）的那张
    // 世界角 φ_i = (i/count)·2π + ringAngle，令 φ_i = π/2 解得
    // i = round(((π/2 - ringAngle) / (2π)) * count) mod count
    const raw = Math.round(((Math.PI / 2 - ringAngleRef.current) / (Math.PI * 2)) * photoCount)
    focusPhotoDetail(((raw % photoCount) + photoCount) % photoCount)
  }, [gesture, phase, replaceMode, photoCount, focusedPhoto, clearFocus, focusPhotoDetail])

  /* ----------------------------- 照片环旋转 ----------------------------- */
  useFrame((_, delta) => {
    // 手势 / 拖拽产生的增量
    const deltaRing = ringRotation - prevRingRotation.current
    if (deltaRing !== 0) {
      ringAngleRef.current += deltaRing
      prevRingRotation.current = ringRotation
    }

    // 星云阶段未聚焦、且不在换图模式时缓慢自转（换图时要静止，方便点击）
    const autoSpin =
      phase === PHASES.NEBULA && focusedPhoto === null && !replaceMode ? AUTO_SPIN * delta : 0
    ringAngleRef.current += autoSpin

    // 相机聚焦使用的世界角度 = 基准角 + ringAngle，
    // 而 group.rotation.y = -ringAngle 恰好使局部点绕 Y 后落在该角度上
    if (ringGroupRef.current) {
      ringGroupRef.current.rotation.y = -ringAngleRef.current
    }
  })

  return (
    <group>
      <ParticleField progress={progress} ripple={ripple} />
      <Ornaments progress={progress} ripple={ripple} />
      <TopStar progress={progress} />
      <Snowflakes progress={progress} />
      <PhotoRing ref={ringGroupRef} progress={progress} />
      <CameraRig
        focusedPhoto={focusedPhoto}
        ringAngleRef={ringAngleRef}
        photoCount={photoCount}
        zoomDetail={zoomDetail}
      />
    </group>
  )
}

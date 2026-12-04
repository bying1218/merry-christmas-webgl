import React, { Suspense } from 'react'
import { OrbitControls, Stars, Sparkles, Environment } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { BlendFunction, KernelSize } from 'postprocessing'
import nightHdr from '@pmndrs/assets/hdri/night.exr.js'
import ChristmasTree from './ChristmasTree'
import { useStore } from '../store'

/**
 * 环境贴图：使用 @pmndrs/assets 以 base64 内联打包的 CC0 HDR 贴图。
 * 相比 drei 的 preset（需从 raw.githubusercontent.com 拉取，国内网络常被墙），
 * 这种方式完全离线可用，且依然提供真实 HDR 的金属/玻璃反射。
 * 想换氛围可把 night 换成同目录下的 dawn / sunset / city / studio / forest 等。
 */
function EnvironmentLight() {
  return <Environment files={nightHdr} background={false} blur={0.6} />
}

export default function Scene() {
  const focusedPhoto = useStore((s) => s.focusedPhoto)

  return (
    <>
      {/* ------------------------------ 光照 ------------------------------ */}
      <ambientLight intensity={0.16} color="#8fa8d8" />

      {/* 暖色主光：照亮树体 */}
      <pointLight position={[4.5, 7, 5]} color="#ffb066" intensity={110} distance={40} decay={2} />

      {/* 冷色补光：勾勒边缘层次 */}
      <pointLight position={[-6, 3.5, -5]} color="#5fa8ff" intensity={85} distance={40} decay={2} />

      {/* 顶部聚光灯：营造神圣感 */}
      <spotLight
        position={[0, 15, 3]}
        angle={0.55}
        penumbra={1}
        intensity={320}
        distance={45}
        decay={2}
        color="#fff0cf"
      />

      {/* ---------------------------- 背景星尘 ---------------------------- */}
      <Stars radius={90} depth={60} count={4200} factor={5} saturation={0} fade speed={0.7} />
      <Sparkles count={220} scale={[26, 20, 26]} size={3.2} speed={0.35} opacity={0.75} color="#ffe9b0" />

      {/* ---------------------------- 主体 3D ---------------------------- */}
      {/* 分开 Suspense：环境贴图加载失败/缓慢时不会阻塞圣诞树渲染 */}
      <Suspense fallback={null}>
        <ChristmasTree />
      </Suspense>
      <Suspense fallback={null}>
        <EnvironmentLight />
      </Suspense>

      {/* ---------------------------- 相机控制 ---------------------------- */}
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.06}
        enablePan={false}
        minDistance={6}
        maxDistance={48}
        minPolarAngle={Math.PI * 0.12}
        maxPolarAngle={Math.PI * 0.86}
        target={[0, 0.5, 0]}
      />

      {/* ---------------------------- 后期处理 ---------------------------- */}
      <EffectComposer disableNormalPass multisampling={4}>
        <Bloom
          intensity={1.35}
          luminanceThreshold={0.22}
          luminanceSmoothing={0.9}
          mipmapBlur
          kernelSize={KernelSize.LARGE}
        />
        <Vignette offset={0.12} darkness={0.92} blendFunction={BlendFunction.NORMAL} />
      </EffectComposer>
    </>
  )
}

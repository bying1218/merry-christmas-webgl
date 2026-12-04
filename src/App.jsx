import React from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import Scene from './components/Scene'
import UI from './components/UI'
import { useStore } from './store'

export default function App() {
  const clearFocus = useStore((s) => s.clearFocus)

  return (
    <div className="scene-stage relative h-full w-full">
      <Canvas
        camera={{ position: [0, 2.4, 26], fov: 42, near: 0.1, far: 400 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl, scene }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          gl.outputColorSpace = THREE.SRGBColorSpace
          scene.background = new THREE.Color('#04060d')
          scene.fog = new THREE.FogExp2('#04060d', 0.0075)
        }}
        onPointerMissed={() => clearFocus()}
      >
        <Scene />
      </Canvas>

      {/* 2D 界面层（DOM 叠加在 Canvas 之上） */}
      <UI />
    </div>
  )
}

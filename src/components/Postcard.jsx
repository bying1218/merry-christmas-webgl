import React, { useEffect, useRef, useState } from 'react'
import { addAfterEffect } from '@react-three/fiber'
import { useStore } from '../store'

function composeCard(scene, photo, caption) {
  const card = document.createElement('canvas')
  card.width = 1500
  card.height = 1000
  const ctx = card.getContext('2d')
  ctx.fillStyle = '#10181e'
  ctx.fillRect(0, 0, 1500, 1000)
  // Keep the tree at the same scale on portrait and landscape devices.
  const height = 850
  const width = scene.width * height / scene.height
  ctx.save()
  ctx.beginPath()
  ctx.rect(42, 42, 742, 916)
  ctx.clip()
  ctx.fillStyle = '#04060d'
  ctx.fillRect(42, 42, 742, 916)
  ctx.drawImage(scene, 413 - width / 2, 76, width, height)
  ctx.restore()
  ctx.strokeStyle = '#ab9264'
  ctx.lineWidth = 2
  ctx.strokeRect(28, 28, 1444, 944)
  ctx.fillStyle = '#f6dfa9'
  ctx.textAlign = 'center'
  ctx.font = 'italic 64px Georgia, serif'
  ctx.fillText('Merry Christmas', 413, 177)
  ctx.font = '27px serif'
  ctx.fillText('我把这一天，挂在了树上。', 413, 890)
  ctx.save()
  ctx.translate(1114, 500)
  ctx.rotate(0.035)
  ctx.fillStyle = '#f4eddf'
  ctx.fillRect(-295, -368, 590, 736)
  ctx.fillStyle = '#e7dfd0'
  ctx.fillRect(-266, -335, 532, 541)
  const scale = Math.min(532 / photo.naturalWidth, 541 / photo.naturalHeight)
  const w = photo.naturalWidth * scale
  const h = photo.naturalHeight * scale
  ctx.drawImage(photo, -w / 2, -64.5 - h / 2, w, h)
  ctx.fillStyle = '#4c4138'
  ctx.font = '29px "KaiTi", serif'
  ctx.fillText(caption, 0, 278, 520)
  ctx.restore()
  return new Promise((resolve, reject) => card.toBlob((blob) =>
    blob ? resolve(blob) : reject(new Error('图片生成失败')), 'image/png'))
}

export default function Postcard() {
  const { memory, closePostcard, requestBloom } = useStore()
  const dialog = useRef()
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const modal = dialog.current
    modal.showModal()
    return () => modal.close()
  }, [])
  useEffect(() => {
    let active = true
    let resultUrl
    setFailed(false)
    const photo = new Image()
    photo.src = memory.src
    // Copy after the renderer has finished this frame, before its buffer is cleared.
    const unsubscribe = addAfterEffect(() => {
      unsubscribe()
      const source = document.querySelector('.scene-stage canvas')
      if (!source?.width) { setFailed(true); return }
      const frame = document.createElement('canvas')
      frame.width = source.width
      frame.height = source.height
      frame.getContext('2d').drawImage(source, 0, 0)
      photo.decode().then(() => composeCard(frame, photo, memory.caption)).then((blob) => {
        if (!active) return
        resultUrl = URL.createObjectURL(blob)
        setUrl(resultUrl)
      }).catch(() => { if (active) setFailed(true) })
    })
    return () => { active = false; unsubscribe(); if (resultUrl) URL.revokeObjectURL(resultUrl) }
  }, [memory, attempt])
  return <dialog className="postcard-dialog" ref={dialog} aria-labelledby="postcard-title"
    onCancel={(e) => { e.preventDefault(); closePostcard() }}>
    <header><h2 id="postcard-title">你的圣诞明信片</h2><button onClick={closePostcard} aria-label="关闭明信片">×</button></header>
    {url ? <img src={url} alt={'圣诞树与拍立得：' + memory.caption} /> :
      <p role="status">{failed ? '图片未能生成。' : '正在冲印…'}</p>}
    <footer><button onClick={requestBloom}>重新选照片</button>
      {url && <a className="primary-action" href={url} download="我的圣诞明信片.png">保存明信片</a>}
      {failed && <button onClick={() => retry((n) => n + 1)}>重新冲印</button>}
    </footer>
  </dialog>
}

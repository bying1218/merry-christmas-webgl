/**
 * 素材配置
 * ---------------------------------------------------------------------------
 * DEFAULT_PHOTOS: 默认照片墙素材，自动收录 src/photos/ 目录下的所有图片，
 *                 往该目录丢图片即可，无需改代码。
 *                 运行时还可在页面左下角「清除全部 / 更换照片模式」动态调整。
 * BGM:            背景音乐地址（建议 mp3）。
 * ---------------------------------------------------------------------------
 */

// require.context 由 webpack 提供，会在构建期自动收集目录下的所有图片
const photoContext = require.context('./photos', false, /\.(png|jpe?g|webp|gif)$/i)

export const DEFAULT_PHOTOS = photoContext
  .keys()
  .sort()
  .map((key) => photoContext(key))

const previews = require.context('./photos/previews', false, /\.webp$/i)
const previewKeys = new Set(previews.keys())
const captions = {
  './096E619BC07BD79C34E80811071B5B4D.png': '拌开这碗面，今天才算开始。',
  './30D172C13BA1A82381B5C43DB10AD3B0.png': '抬头，尖塔刚好划过蓝天。',
  './358D68467E716BFABDE972D92DA24EFA.png': '树梢替我留住了这一小片晚霞。',
  './5F844F8F2AC1D3035386F38793C07CCD.png': '天快黑了，我们又看了一会儿。',
  './62B7705E4274589D9FB4EC1AA1BD62F7.png': '光落进水里，碎成另一片天空。',
  './6BE9567AF7693954BF683B286726D944.png': '把两个人的笑，装进同一张照片。',
  './7CFC8AE8FA4C18C14CC40D25D04377B1.png': '隔着一江水，看对岸的灯一盏盏亮。',
  './7D00C3016669770CA7455B1A481206BD.png': '绕过这道弯，还能听见身后的脚步声。',
  './87D644A473C34CFA2CBDCD86DC3FAF68.png': '在陌生的广场，也有熟悉的人。',
  './8BA2EF11CD2C6855CD98FF5E526B424D.png': '扇子上的颜色，比记忆还鲜艳。',
  './8BAD73EEFF384FAEC848AA4C6EFBF35F.png': '那天抬头，看见一整面红色的字。',
  './957F200C9253FCADDF6E5698D8D5F23B.png': '菜摆满桌，还有人伸着筷子。',
  './9C63F8298C7FA63A15BBFB604B750F6E.png': '靠近一点，刚好都在镜头里。',
  './AB8DACB6305A3B63FCEF1EA6CC130800.png': '掀开锅盖的时候，香气先跑了出来。',
  './AD7340F6A4D1F24E5DC6D91613DCD738.png': '站在雕塑前的我们，小小的一排。',
  './B23AE26AFDAE3229287014FECCD70B13.png': '灯光亮起，记住了台前的这一刻。',
}
const photoDetails = new Map(photoContext.keys().map((key) => {
  const original = photoContext(key)
  const previewKey = key + '.webp'
  return [original, {
    preview: previewKeys.has(previewKey) ? previews(previewKey) : original,
    caption: captions[key] || '把今天挂在星光里。',
  }]
}))

export const previewOf = (src) => photoDetails.get(src)?.preview || src
export const captionOf = (src) => photoDetails.get(src)?.caption || '把今天挂在星光里。'

/**
 * 背景音乐：Merry Christmas Mr. Lawrence — 坂本龍一
 *
 * src         网易云音乐外链（song id = 4899152）。
 *             实测该外链 302 跳转到 CDN 后返回 audio/mpeg，且带
 *             Access-Control-Allow-Origin: *，可直接被 <audio> 播放。
 *             换歌时把 id 换成歌曲页 music.163.com/song?id=<ID> 里的数字即可。
 * fallbackSrc 备用本地音源：把 mp3 放到 public/audio/ 目录下即自动生效。
 *             外链失效（需 VIP / 下架 / 地区限制）时会退回本地文件。
 */
export const BGM = {
  src: 'https://music.163.com/song/media/outer/url?id=4899152.mp3',
  fallbackSrc: '/audio/merry-christmas-mr-lawrence.mp3',
  title: 'Merry Christmas Mr. Lawrence',
  artist: '坂本龍一',
}

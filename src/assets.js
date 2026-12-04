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

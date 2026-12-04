# Merry Christmas WebGL

点亮树顶的星星，挑一张今年想留下的照片。握拳或轻触，让它沿着金线飞回树梢。再点一次星星，就能把此刻的圣诞树、照片和题注印成一张明信片。

**[打开在线作品](https://merry-christmas-webgl.pages.dev/)**

[![线上作品实机画面：星空中的粒子圣诞树、金色手写标题和手势控制面板](docs/tree.jpg)](https://merry-christmas-webgl.pages.dev/)

## 怎么玩

用鼠标或触屏就能走完全程。想用手势时，点击「开启手势」，允许摄像头访问后，让整只手进入画面。

| 想做什么 | 鼠标或触屏 | 手势 |
| --- | --- | --- |
| 打开相册 | 点树顶星星或下方的「点亮星星，打开相册」 | 张开五指 |
| 选一张照片 | 点相框或「挑一张照片」，用左右箭头换片 | 张掌左右滑动，捏合近看 |
| 把照片挂上树顶 | 选片后点「把这张挂上树顶」 | 选片后握拳 |
| 保存明信片 | 回到树形后点星星，再点「保存明信片」，下载 1500 × 1000 像素的 PNG | |
| 换成自己的照片 | 展开「管理相册」，开启「更换照片」，点击相框选择本地图片 | |
| 更换配乐 | 展开「配乐」，在「歌单」中粘贴网易云歌曲或歌单链接 | |

照片和选片状态保存在当前页面会话中。浏览器在本地生成明信片，导出的 PNG 可以在关闭网页后保留。

摄像头默认关闭。MediaPipe 在浏览器中处理视频帧，首次启用需要联网加载识别模型和 WASM。网页使用 HTTPS 或 localhost 时才能申请摄像头权限。默认配乐《Merry Christmas Mr. Lawrence》通过外部音源播放，可用性取决于音源和浏览器的播放策略。

![在手机浏览器生成的明信片，左侧为圣诞树，右侧为所选照片与题注](docs/postcard.jpg)

## 画面如何形成

树体由 5,200 个实例化粒子构成，140 个装饰球沿螺线排列。GSAP 驱动树形和星云之间的过渡，Zustand 记录当前阶段、手势和聚焦的照片。冷暖光、HDR 环境反射和 Bloom 共同塑造金属装饰的亮面。

仓库随附 16 张默认图片和配套题注。照片环优先使用 400 像素 WebP 预览，仅在聚焦时读取对应原图。照片环按图片数量排布，横图和竖图按各自的宽高比缩放进相框。

## 本地运行

安装 Node.js 22 或 24 及 npm，在终端执行以下命令。

```sh
git clone https://github.com/bying1218/merry-christmas-webgl.git
cd merry-christmas-webgl
npm ci
npm run dev
```

开发服务器默认使用 [localhost:5173](http://localhost:5173)。执行 `npm run build` 生成 `dist/`。在 Cloudflare Pages 中从仓库构建时，项目根目录选择仓库根目录，构建命令填 `npm run build`，输出目录填 `dist`。

## 从哪里改

| 文件 | 内容 |
| --- | --- |
| [ChristmasTree.jsx](src/components/ChristmasTree.jsx) | 树体粒子、装饰球、照片环、斥力与形态过渡 |
| [Scene.jsx](src/components/Scene.jsx) | 相机控制、灯光、环境贴图与后期处理 |
| [HandTracker.jsx](src/components/HandTracker.jsx) | 摄像头、手部关键点、手势判定与滑动 |
| [UI.jsx](src/components/UI.jsx) | 操作提示、照片管理与音乐播放器 |
| [Postcard.jsx](src/components/Postcard.jsx) | 将当前树形画面、所选照片和题注排成可下载的明信片 |
| [store.js](src/store.js) | 场景阶段、手势、相册与相机聚焦状态 |
| [geometry.js](src/utils/geometry.js) | 圆锥、球面与环形布局的坐标计算 |
| [photos](src/photos) · [assets.js](src/assets.js) | 默认图片与配乐配置。将 PNG、JPEG、WebP 或 GIF 放入图片目录，重新构建即可收录 |

使用 React 18、Three.js、React Three Fiber、Drei、GSAP、Zustand、MediaPipe Tasks Vision、Tailwind CSS 和 Webpack。

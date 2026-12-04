# Merry Christmas WebGL

张开手，树上的灯和枝叶向四周散开，露出一圈拍立得。左右移动手掌，照片从眼前经过。握拳，星云又收成一棵圣诞树。

**[打开在线作品](https://merry-christmas-webgl.pages.dev/)**

[![线上作品实机画面：星空中的粒子圣诞树、金色手写标题和手势控制面板](docs/tree.png)](https://merry-christmas-webgl.pages.dev/)

## 交互实拍

| 张开手掌，展开星云照片墙 | 捏合手指，聚焦单张照片 |
| --- | --- |
| [![星云中的环形照片墙与张掌手势](docs/nebula.png)](docs/nebula.png) | [![捏合后，镜头拉近第 4 张照片](docs/focus.png)](docs/focus.png) |
| **从本地选择替换照片** | **载入自定义网易云歌单** |
| [![更换模式下打开本地图片选择窗口](docs/replace-photo.png)](docs/replace-photo.png) | [![圣诞树前的网易云歌单播放器](docs/playlist.png)](docs/playlist.png) |

## 怎么玩

建议先在带摄像头的电脑上打开作品。移动鼠标经过树枝，可以看到附近的粒子让开，再慢慢回到原位。想打开照片墙，点击右上角的 **OPEN CAMERA**，允许摄像头访问，等预览出现后，让整只手进入画面。

| 想做什么 | 操作 |
| --- | --- |
| 打开照片墙 | 面向摄像头张开五指，等待树形展开 |
| 浏览照片 | 保持张掌，左右移动手掌转动照片环 |
| 看清一张照片 | 点击相框让镜头靠近。聚焦后左右摆掌可切换相邻照片，点击空白处退出聚焦 |
| 查看细节 | 在星云中用拇指和食指捏合，可进入或退出近看状态 |
| 回到树形 | 在星云中握拳 |
| 换成自己的照片 | 打开「更换照片模式」，点击想替换的相框，选择本地图片。更换仅在本次页面会话生效 |
| 更换配乐 | 点击底部的「歌单」，粘贴网易云歌曲或歌单链接 |

摄像头默认关闭。MediaPipe 在浏览器中处理视频帧，首次启用需要联网加载识别模型和 WASM。网页使用 HTTPS 或 localhost 时才能申请摄像头权限。默认配乐《Merry Christmas Mr. Lawrence》通过外部音源播放，可用性取决于音源和浏览器的播放策略。

## 画面如何形成

树体由 5,200 个实例化粒子构成，140 个装饰球沿螺线排列。GSAP 驱动树形和星云之间的过渡，Zustand 记录当前阶段、手势和聚焦的照片。冷暖光、HDR 环境反射和 Bloom 共同塑造金属装饰的亮面。

仓库随附 16 张默认图片。照片环按图片数量排布，横图和竖图按各自的宽高比缩放进相框。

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
| [store.js](src/store.js) | 场景阶段、手势、相册与相机聚焦状态 |
| [geometry.js](src/utils/geometry.js) | 圆锥、球面与环形布局的坐标计算 |
| [photos](src/photos) · [assets.js](src/assets.js) | 默认图片与配乐配置。将 PNG、JPEG、WebP 或 GIF 放入图片目录，重新构建即可收录 |

使用 React 18、Three.js、React Three Fiber、Drei、GSAP、Zustand、MediaPipe Tasks Vision、Tailwind CSS 和 Webpack。

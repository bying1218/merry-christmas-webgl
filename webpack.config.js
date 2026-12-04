const path = require('path')
const HtmlWebpackPlugin = require('html-webpack-plugin')

module.exports = (_env, argv) => {
  const isProd = argv.mode === 'production'
  return {
    mode: isProd ? 'production' : 'development',
    entry: path.resolve(__dirname, 'src/index.jsx'),
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: isProd ? 'assets/[name].[contenthash].js' : 'assets/[name].js',
      assetModuleFilename: 'assets/[name].[hash][ext]',
      publicPath: '/',
      clean: true,
    },
    resolve: {
      extensions: ['.js', '.jsx', '.json'],
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    module: {
      rules: [
        {
          test: /\.(js|jsx)$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
          },
        },
        {
          test: /\.css$/i,
          use: ['style-loader', 'css-loader', 'postcss-loader'],
        },
        {
          test: /\.(png|jpe?g|gif|webp|svg)$/i,
          type: 'asset/resource',
        },
        {
          test: /\.(mp3|wav|ogg|hdr|glb|gltf)$/i,
          type: 'asset/resource',
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: path.resolve(__dirname, 'public/index.html'),
        favicon: false,
      }),
    ],
    devServer: {
      static: {
        directory: path.resolve(__dirname, 'public'),
      },
      historyApiFallback: true,
      hot: true,
      port: 5173,
      open: true,
      client: {
        // 仅在出现真实错误时弹出遮罩，警告不弹（如 @mediapipe 内部动态 import 警告）
        overlay: { errors: true, warnings: false, runtimeErrors: true },
      },
    },
    // 过滤 MediaPipe 官方包内部动态 import 产生的无害警告
    ignoreWarnings: [
      { module: /node_modules[\\/](@mediapipe|mediapipe)[\\/]/ },
    ],
    stats: {
      warnings: false,
    },
    performance: {
      hints: false,
    },
    devtool: isProd ? false : 'eval-source-map',
  }
}

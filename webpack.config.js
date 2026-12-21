const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');
const webpack = require('webpack');

module.exports = {
  mode: 'development',
  entry: './src/app/index.tsx',
  resolve: {
    alias: {
      '@seabattle/game-core$': path.resolve(__dirname, 'packages/game-core/src'),
      '@seabattle/game-protocol$': path.resolve(__dirname, 'packages/game-protocol/src'),
      '@/*': path.resolve(__dirname, 'src/*'),
    },
    extensions: ['.ts', '.tsx', '.js'],
  },
  output: {
    path: path.join(__dirname, '/build'),
    filename: 'seabattle.min.js',
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        loader: 'esbuild-loader',
        options: {
          loader: 'tsx',
          target: 'es2017',
          jsx: 'automatic',
        },
      },
      {
        test: /\.scss$/,
        use: [
          MiniCssExtractPlugin.loader,
          'css-loader',
          {
            loader: 'sass-loader',
            options: {
              sassOptions: {
                loadPaths: [path.resolve(__dirname, 'src')],
              },
            },
          },
        ],
      },
    ],
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: './src/app/index.html',
    }),
    new HtmlWebpackPlugin({
      template: './src/app/index.html',
      filename: '404.html',
    }),
    new MiniCssExtractPlugin({
      filename: 'css/seabattle.min.css',
      ignoreOrder: true,
    }),
    new webpack.DefinePlugin({
      'process.env.PUBLIC_URL': JSON.stringify(''),
      'process.env.API_URL': JSON.stringify(process.env.API_URL ?? 'http://localhost:3001'),
      'process.env.WS_URL': JSON.stringify(process.env.WS_URL || 'ws://localhost:3001'),
    }),
  ],
  optimization: {
    minimizer: ['...', new CssMinimizerPlugin()],
  },
  devServer: {
    hot: true,
    open: true,
    historyApiFallback: true,
  },
};

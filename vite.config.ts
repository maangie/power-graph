/**
 * Vite と Vitest の設定。
 * base を './' にして、ビルドしたページを置く場所 (サブディレクトリ) に関係なく読み込めるようにする。
 */
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
  },
  test: {
    include: ['test/**/*.test.ts'],
  },
})

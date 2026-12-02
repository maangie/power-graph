/**
 * ページのファイル同士のつながりのテスト。ブラウザを使わず、ファイルの中身だけを確かめる。
 * ファイルは Vite の ?raw で文字列として読み込む。
 */
import { expect, test } from 'vitest'
import html from '../index.html?raw'
import app from '../src/app.ts?raw'

test('index.html が src/app.ts をモジュールとして読み込む', () => {
  expect(html).toMatch(/<script type="module" src="\/src\/app\.ts"><\/script>/)
})

test('app.ts が $() で使う id が index.html にある', () => {
  const ids = new Set([...app.matchAll(/\$(?:<\w+>)?\('([\w-]+)'\)/g)].map(m => m[1]))
  expect(ids.size).toBeGreaterThan(10)
  for (const id of ids) expect(html, `id="${id}" が index.html にない`).toMatch(new RegExp(`id="${id}"`))
})

test('範囲のプリセットのボタンが「最小,最大」の形になっている', () => {
  const ranges = [...html.matchAll(/data-r="([^"]+)"/g)].map(m => m[1].split(',').map(Number))
  expect(ranges).toHaveLength(4)
  for (const [a, b] of ranges) expect(a, `${a},${b} が逆になっている`).toBeLessThan(b)
})

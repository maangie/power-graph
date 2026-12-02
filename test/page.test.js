/**
 * ページのファイル同士のつながりのテスト。ブラウザを使わず、ファイルの中身だけを確かめる。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/**
 * リポジトリの中のファイルを文字列で読む。
 * @param {string} name - リポジトリの根からのパス
 * @returns {string} ファイルの中身
 */
const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')

const html = read('index.html')
const app = read('app.js')

test('index.html が app.js をモジュールとして読み込む', () => {
  assert.match(html, /<script type="module" src="app\.js"><\/script>/)
})

test('app.js が getElementById で使う id が index.html にある', () => {
  const ids = new Set([...app.matchAll(/\$\('([\w-]+)'\)/g)].map(m => m[1]))
  for (const id of ['lo', 'hi']) ids.add(id)
  assert.ok(ids.size > 5)
  for (const id of ids) assert.match(html, new RegExp(`id="${id}"`), `id="${id}" が index.html にない`)
})

test('範囲のプリセットのボタンが「最小,最大」の形になっている', () => {
  const ranges = [...html.matchAll(/data-r="([^"]+)"/g)].map(m => m[1].split(',').map(Number))
  assert.equal(ranges.length, 4)
  for (const [a, b] of ranges) assert.ok(a < b, `${a},${b} が逆になっている`)
})

/**
 * calc.js のテスト。期待値は Python の cmath (complex(x - 5) ** (x * x - 64)) で求めたもの。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { logAbs, theta, sup, sci, fmtY, fmtTheta, findMinX, nice, symlog, kindOf } from '../calc.js'

/**
 * x での y を、実部と虚部の組にして返す (|y| が大きくても桁があふれない範囲で使う)。
 * @param {number} x - x の値
 * @returns {[number, number]} [実部, 虚部]
 */
const complexY = x => {
  const r = 10 ** logAbs(x)
  return [r * Math.cos(theta(x)), r * Math.sin(theta(x))]
}

/**
 * 相対誤差が tol 以内であることを確かめる。期待値が 0 なら絶対誤差で比べる。
 * @param {number} actual - 実際の値
 * @param {number} expected - 期待する値
 * @param {number} [tol=1e-4] - 許す誤差
 * @returns {void}
 */
const near = (actual, expected, tol = 1e-4) => {
  const err = expected === 0 ? Math.abs(actual) : Math.abs(actual - expected) / Math.abs(expected)
  assert.ok(err <= tol, `${actual} と ${expected} の差が大きすぎる`)
}

const REFERENCE = [{
  x: -10, re: 2.1842e+42, im: 0,
}, {
  x: -8, re: 1, im: 0,
}, {
  x: 0, re: 1.8447e-45, im: 0,
}, {
  x: 3, re: -2.7756e-17, im: 0,
}, {
  x: 4, re: 1, im: 0,
}, {
  x: 4.5, re: 1.0460e+13, im: 1.0460e+13,
}, {
  x: 5.5, re: 1.4446e+10, im: 0,
}, {
  x: 6, re: 1, im: 0,
}, {
  x: 7.5, re: 8.2407e-04, im: 0,
}, {
  x: 8, re: 1, im: 0,
}, {
  x: 9, re: 1.7180e+10, im: 0,
}]

test('y の実部と虚部が Python の cmath の値と一致する', () => {
  for (const { x, re, im } of REFERENCE) {
    const [r, i] = complexY(x)
    near(r, re)
    if (im === 0) near(i / Math.hypot(r, i), 0, 1e-9)
    else near(i, im)
  }
})

test('logAbs: y = 1 の点で 0、x = 5 で無限大になる', () => {
  // 0 × log₁₀ の結果は −0 になることがあるので、=== で比べる
  for (const x of [-8, 4, 6, 8]) assert.ok(logAbs(x) === 0, `x = ${x}`)
  assert.equal(logAbs(5), Infinity)
  near(logAbs(9), 17 * Math.log10(4), 1e-12)
})

test('theta: x > 5 では 0、x < 5 では π(x² − 64)', () => {
  assert.equal(theta(7), 0)
  assert.equal(theta(3), -55 * Math.PI)
  assert.equal(theta(0), -64 * Math.PI)
})

test('sup: 数を上付き文字にする', () => {
  assert.equal(sup(-45), '⁻⁴⁵')
  assert.equal(sup(98), '⁹⁸')
})

test('sci: 指数が −3〜5 なら小数、それ以外は仮数×10の指数で書く', () => {
  assert.equal(sci(0), '1')
  assert.equal(sci(Math.log10(1234.5)), '1234.5')
  assert.equal(sci(Math.log10(2.184e42)), '2.184×10⁴²')
  assert.equal(sci(Math.log10(2.776e-17), -1), '−2.776×10⁻¹⁷')
  assert.equal(sci(Infinity), '∞')
  assert.equal(sci(-Infinity), '0')
})

test('sci: 仮数が 10 に繰り上がるときは指数を 1 つ上げる', () => {
  assert.equal(sci(Math.log10(9.99999e20)), '1.000×10²¹')
})

test('fmtY: 実数・負の実数・複素数・無限大を書き分ける', () => {
  assert.equal(fmtY(-10), '2.184×10⁴²')
  assert.equal(fmtY(3), '−2.776×10⁻¹⁷')
  assert.equal(fmtY(6), '1')
  assert.equal(fmtY(4.5), '1.046×10¹³ + 1.046×10¹³ i')
  assert.equal(fmtY(5), '∞')
})

test('fmtY: 虚部が負なら引き算で書く', () => {
  // x = −√63.5 では θ = −0.5π なので y は負の純虚数
  assert.match(fmtY(-Math.sqrt(63.5)), /^−[^+−]+ i$/)
  // x = −√62.5 では θ = −1.5π ≡ 0.5π なので正の純虚数
  assert.match(fmtY(-Math.sqrt(62.5)), /^[^+−]+ i$/)
  // x = −√63.75 では θ = −0.25π なので、実部が正で虚部が負
  assert.match(fmtY(-Math.sqrt(63.75)), /^[^+−]+ − [^+−]+ i$/)
})

test('fmtTheta: 偏角を π の何倍かで書く', () => {
  assert.equal(fmtTheta(7), '0（正の実数）')
  assert.equal(fmtTheta(4.5), '0.250π')
  assert.equal(fmtTheta(3), '1.000π')
  assert.equal(fmtTheta(0), '0.000π')
})

test('findMinX: 6 < x < 8 の谷の底を求める', () => {
  const x = findMinX()
  near(x, 6.8887, 1e-4)
  assert.ok(logAbs(x) < logAbs(x - 1e-3) && logAbs(x) < logAbs(x + 1e-3))
  assert.equal(sci(logAbs(x)), '2.696×10⁻⁵')
})

test('nice: 幅のおよそ 1/6 になる 1・2・5 の倍数を選ぶ', () => {
  assert.equal(nice(24), 5)
  assert.equal(nice(6), 1)
  near(nice(1), .2, 1e-12)
  assert.equal(nice(150), 20)
})

test('symlog: 符号を保ち、大きい値ではほぼ log₁₀|v| − k になる', () => {
  assert.equal(symlog(10, 0, 0), 0)
  assert.equal(symlog(-Infinity, 1, 0), 0)
  assert.equal(symlog(40, 1, 0), 40)
  assert.equal(symlog(40, -1, 0), -40)
  near(symlog(0, 1, 0), Math.log10(2), 1e-12)
  assert.ok(symlog(3, 1, 0) < symlog(4, 1, 0))
})

test('kindOf: x < 5 では指数が整数のときだけ実数', () => {
  assert.equal(kindOf(9), '実数（x > 5）')
  assert.equal(kindOf(3), '実数（指数が整数）')
  assert.equal(kindOf(-10), '実数（指数が整数）')
  assert.equal(kindOf(4.5), '複素数')
})

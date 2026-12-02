/**
 * calc.ts のテスト。期待値は Python の cmath (complex(x - 5) ** (x * x - 64)) で求めたもの。
 */
import { describe, expect, test } from 'vitest'
import { logAbs, theta, sup, sci, fmtY, fmtTheta, findMinX, nice, symlog, kindOf } from '../src/calc'

/**
 * x での y を、実部と虚部の組にして返す (|y| が大きくても桁があふれない範囲で使う)。
 * @param x - x の値
 * @returns [実部, 虚部]
 */
const complexY = (x: number): [number, number] => {
  const r = 10 ** logAbs(x)
  return [r * Math.cos(theta(x)), r * Math.sin(theta(x))]
}

/**
 * 相対誤差が tol 以内であることを確かめる。期待値が 0 なら絶対誤差で比べる。
 * @param actual - 実際の値
 * @param expected - 期待する値
 * @param tol - 許す誤差
 * @returns なし
 */
const near = (actual: number, expected: number, tol = 1e-4): void => {
  const err = expected === 0 ? Math.abs(actual) : Math.abs(actual - expected) / Math.abs(expected)
  expect(err, `${actual} と ${expected} の差`).toBeLessThanOrEqual(tol)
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

describe('y の値', () => {
  test.each(REFERENCE)('x = $x で Python の cmath の値と一致する', ({ x, re, im }) => {
    const [r, i] = complexY(x)
    near(r, re)
    if (im === 0) near(i / Math.hypot(r, i), 0, 1e-9)
    else near(i, im)
  })
})

test('logAbs: y = 1 の点で 0、x = 5 で無限大になる', () => {
  // 0 × log₁₀ の結果は −0 になることがあるので、=== で比べる
  for (const x of [-8, 4, 6, 8]) expect(logAbs(x) === 0, `x = ${x}`).toBe(true)
  expect(logAbs(5)).toBe(Infinity)
  near(logAbs(9), 17 * Math.log10(4), 1e-12)
})

test('theta: x > 5 では 0、x < 5 では π(x² − 64)', () => {
  expect(theta(7)).toBe(0)
  expect(theta(3)).toBe(-55 * Math.PI)
  expect(theta(0)).toBe(-64 * Math.PI)
})

test('sup: 数を上付き文字にする', () => {
  expect(sup(-45)).toBe('⁻⁴⁵')
  expect(sup(98)).toBe('⁹⁸')
})

describe('sci', () => {
  test('指数が −3〜5 なら小数、それ以外は仮数×10の指数で書く', () => {
    expect(sci(0)).toBe('1')
    expect(sci(Math.log10(1234.5))).toBe('1234.5')
    expect(sci(Math.log10(2.184e42))).toBe('2.184×10⁴²')
    expect(sci(Math.log10(2.776e-17), -1)).toBe('−2.776×10⁻¹⁷')
    expect(sci(Infinity)).toBe('∞')
    expect(sci(-Infinity)).toBe('0')
  })

  test('仮数が 10 に繰り上がるときは指数を 1 つ上げる', () => {
    expect(sci(Math.log10(9.99999e20))).toBe('1.000×10²¹')
  })
})

describe('fmtY', () => {
  test('実数・負の実数・複素数・無限大を書き分ける', () => {
    expect(fmtY(-10)).toBe('2.184×10⁴²')
    expect(fmtY(3)).toBe('−2.776×10⁻¹⁷')
    expect(fmtY(6)).toBe('1')
    expect(fmtY(4.5)).toBe('1.046×10¹³ + 1.046×10¹³ i')
    expect(fmtY(5)).toBe('∞')
  })

  test('虚部が負なら引き算で書く', () => {
    // x = −√63.5 では θ = −0.5π なので y は負の純虚数
    expect(fmtY(-Math.sqrt(63.5))).toMatch(/^−[^+−]+ i$/)
    // x = −√62.5 では θ = −1.5π ≡ 0.5π なので正の純虚数
    expect(fmtY(-Math.sqrt(62.5))).toMatch(/^[^+−]+ i$/)
    // x = −√63.75 では θ = −0.25π なので、実部が正で虚部が負
    expect(fmtY(-Math.sqrt(63.75))).toMatch(/^[^+−]+ − [^+−]+ i$/)
  })
})

test('fmtTheta: 偏角を π の何倍かで書く', () => {
  expect(fmtTheta(7)).toBe('0（正の実数）')
  expect(fmtTheta(4.5)).toBe('0.250π')
  expect(fmtTheta(3)).toBe('1.000π')
  expect(fmtTheta(0)).toBe('0.000π')
})

test('findMinX: 6 < x < 8 の谷の底を求める', () => {
  const x = findMinX()
  near(x, 6.8887, 1e-4)
  expect(logAbs(x)).toBeLessThan(logAbs(x - 1e-3))
  expect(logAbs(x)).toBeLessThan(logAbs(x + 1e-3))
  expect(sci(logAbs(x))).toBe('2.696×10⁻⁵')
})

test('nice: 幅のおよそ 1/6 になる 1・2・5 の倍数を選ぶ', () => {
  expect(nice(24)).toBe(5)
  expect(nice(6)).toBe(1)
  expect(nice(1)).toBeCloseTo(.2, 12)
  expect(nice(150)).toBe(20)
})

test('symlog: 符号を保ち、大きい値ではほぼ log₁₀|v| − k になる', () => {
  expect(symlog(10, 0, 0)).toBe(0)
  expect(symlog(-Infinity, 1, 0)).toBe(0)
  expect(symlog(40, 1, 0)).toBe(40)
  expect(symlog(40, -1, 0)).toBe(-40)
  expect(symlog(0, 1, 0)).toBeCloseTo(Math.log10(2), 12)
  expect(symlog(3, 1, 0)).toBeLessThan(symlog(4, 1, 0))
})

test('kindOf: x < 5 では指数が整数のときだけ実数', () => {
  expect(kindOf(9)).toBe('実数（x > 5）')
  expect(kindOf(3)).toBe('実数（指数が整数）')
  expect(kindOf(-10)).toBe('実数（指数が整数）')
  expect(kindOf(4.5)).toBe('複素数')
})

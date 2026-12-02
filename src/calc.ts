/**
 * y = (x − 5)^(x² − 64) の計算をまとめたモジュール。
 * y の値は 10⁻⁴⁵ から 10⁹⁸ まで広がり、浮動小数点ではあふれるので、
 * log₁₀|y| と偏角 θ に分けて扱う (y = 10^L · e^{iθ}、主値)。
 */

/** x での y の種類。 */
export type Kind = '実数（x > 5）' | '実数（指数が整数）' | '複素数'

const SUP: Record<string, string> = {
  '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
}

/**
 * log₁₀|y| を返す。
 * @param x - x の値
 * @returns log₁₀|y|。x = 5 では Infinity
 */
export const logAbs = (x: number): number => (x * x - 64) * Math.log10(Math.abs(x - 5))

/**
 * y の偏角 θ を返す。x < 5 では Log(x − 5) = ln|x − 5| + iπ なので θ = π(x² − 64)。
 * @param x - x の値
 * @returns 偏角 (ラジアン)。x > 5 では 0
 */
export const theta = (x: number): number => x < 5 ? Math.PI * (x * x - 64) : 0

/**
 * 数を上付き文字の文字列にする。
 * @param n - 整数
 * @returns 上付き文字の文字列 (例: -45 → '⁻⁴⁵')
 */
export const sup = (n: number | string): string => String(n).split('').map(c => SUP[c] ?? c).join('')

/**
 * 対数と符号から、読みやすい数の文字列を作る。
 * 指数が −3〜5 なら普通の小数、それ以外は「仮数×10の指数」で書く。
 * @param lv - 値の絶対値の log₁₀
 * @param sign - 値の符号 (負なら '−' を付ける)
 * @returns 数の文字列 (例: '2.184×10⁴²')
 */
export const sci = (lv: number, sign = 1): string => {
  if (lv === Infinity) return '∞'
  if (lv === -Infinity) return '0'
  let e = Math.floor(lv)
  let m = 10 ** (lv - e)
  if (m >= 9.9995) {
    m = 1
    e++
  }
  const s = sign < 0 ? '−' : ''
  if (e >= -3 && e <= 5) return s + Number((10 ** lv).toPrecision(5)).toString()
  return `${s}${m.toFixed(3)}×10${sup(e)}`
}

/**
 * y を「a + bi」の形の文字列にする。虚部が 0 なら実数だけ、実部が 0 なら虚数だけを書く。
 * @param x - x の値
 * @returns y の文字列 (例: '1.046×10¹³ + 1.046×10¹³ i')
 */
export const fmtY = (x: number): string => {
  const L = logAbs(x)
  const t = theta(x)
  const c = Math.cos(t)
  const s = Math.sin(t)
  if (!isFinite(L)) return '∞'
  const re = Math.abs(c) < 1e-12 ? null : sci(L + Math.log10(Math.abs(c)), Math.sign(c))
  const im = Math.abs(s) < 1e-9 ? null : sci(L + Math.log10(Math.abs(s)), 1)
  if (!im) return re ?? '0'
  const op = re ? (s < 0 ? ' − ' : ' + ') : (s < 0 ? '−' : '')
  return `${re ?? ''}${op}${im} i`
}

/**
 * 偏角 θ を、π の何倍か (−1 より大きく 1 以下) の文字列にする。
 * @param x - x の値
 * @returns 偏角の文字列 (例: '0.250π')。x > 5 では '0（正の実数）'
 */
export const fmtTheta = (x: number): string => {
  if (x > 5) return '0（正の実数）'
  let k = ((x * x - 64) % 2 + 2) % 2
  if (k > 1) k -= 2
  return `${k.toFixed(3)}π`
}

/**
 * 6 < x < 8 の谷の底の x を返す。d/dx[(x² − 64)·ln(x − 5)] = 0 を二分法で解く。
 * @returns 最小値をとる x
 */
export const findMinX = (): number => {
  const dg = (x: number) => 2 * x * Math.log(x - 5) + (x * x - 64) / (x - 5)
  let a = 6
  let b = 8
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2
    if (dg(m) < 0) a = m
    else b = m
  }
  return (a + b) / 2
}

/**
 * 軸の目盛の間隔を、幅のおよそ 1/6 になる 1・2・5 の倍数から選ぶ。
 * @param span - 軸の幅
 * @returns 目盛の間隔
 */
export const nice = (span: number): number => {
  const raw = span / 6
  const p = 10 ** Math.floor(Math.log10(raw))
  const f = raw / p
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p
}

/**
 * 対称な対数目盛の値 sign(v)·log₁₀(1 + |v| / 10^k) を、v の対数から求める。
 * @param lv - |v| の log₁₀
 * @param sign - v の符号 (0 なら 0 を返す)
 * @param kExp - 目盛の基準の指数 k
 * @returns 目盛の上での位置
 */
export const symlog = (lv: number, sign: number, kExp: number): number => {
  if (sign === 0 || lv === -Infinity) return 0
  const d = lv - kExp
  return Math.sign(sign) * (d > 15 ? d : Math.log10(1 + 10 ** d))
}

/**
 * x での y の種類を返す。x < 5 では、指数 x² − 64 が整数のときだけ実数になる。
 * @param x - x の値
 * @returns y の種類
 */
export const kindOf = (x: number): Kind => {
  if (x > 5) return '実数（x > 5）'
  return Number.isInteger(x * x - 64) ? '実数（指数が整数）' : '複素数'
}

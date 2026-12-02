/**
 * グラフページの描画と操作。計算は calc.ts に任せ、ここでは SVG を描いて入力に応える。
 */
import { logAbs, theta, sup, sci, fmtY, fmtTheta, findMinX, nice, symlog, kindOf } from './calc'

/** 副図の縦軸の種類。'sym' は対称な対数目盛、'unit' は y / |y|。 */
type Mode = 'sym' | 'unit'

/** 標本点。L は log₁₀|y|、t は偏角。 */
interface Point {
  x: number
  L: number
  t: number
}

/** 図の座標変換と大きさ。 */
interface Geo {
  X: (x: number) => number
  Y: (v: number) => number
  W: number
  H: number
}

/**
 * id から要素を取り出す。見つからなければ例外を投げる。
 * @param id - 要素の id
 * @returns 要素
 */
const $ = <T extends Element = HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} がありません`)
  return el as unknown as T
}

const xMin = findMinX()
const BINS = 16
const M = { l: 64, r: 44, t: 14, b: 34 }
const s1 = $<SVGSVGElement>('s1')
const s2 = $<SVGSVGElement>('s2')
const loInput = $<HTMLInputElement>('lo')
const hiInput = $<HTMLInputElement>('hi')
let lo = -12
let hi = 12
let mode: Mode = 'sym'
let cur: number | null = null
let geo1: Geo | null = null
let geo2: Geo | null = null

$('minNote').textContent =
  `6 < x < 8 では y < 1 の谷になり、x ≈ ${xMin.toFixed(4)} で最小値 y ≈ ${sci(logAbs(xMin))} をとります。`
try {
  const r: unknown = JSON.parse(localStorage.getItem('pg-range') ?? 'null')
  if (Array.isArray(r) && typeof r[0] === 'number' && typeof r[1] === 'number' && r[0] < r[1]) [lo, hi] = r
} catch (e) {}

/**
 * 数を表示用の文字列にする (マイナスは '−' にする)。
 * @param v - 数
 * @returns 小数第 4 位までの文字列
 */
const num = (v: number): string => String(+v.toFixed(4)).replace('-', '−')

/**
 * 読み取りの位置の既定値を返す (x = 7 が範囲にあれば 7、なければ範囲の中央)。
 * @returns x の値
 */
const defaultX = (): number => lo < 7 && hi > 7 ? 7 : (lo + hi) / 2

/**
 * 表示範囲 [lo, hi] から x を等間隔に取り、log₁₀|y| と偏角を求める。
 * @param W - 描画領域の幅 (ピクセル)。点の数を決めるのに使う
 * @returns 標本点の配列
 */
const sample = (W: number): Point[] => {
  const n = Math.max(800, Math.min(6000, Math.round(W * 5)))
  const pts: Point[] = []
  for (let i = 0; i < n; i++) {
    const x = lo + (hi - lo) * i / (n - 1)
    if (x !== 5) pts.push({ x, L: logAbs(x), t: theta(x) })
  }
  return pts
}

/**
 * cos θ の段階 k に対応する線の色を返す (負の実数 = 赤、純虚数 = 灰、正の実数 = 青)。
 * @param k - 段階 (0〜BINS)
 * @returns CSS の色
 */
const binColor = (k: number): string => {
  const t = k / BINS
  if (t >= .5) return `color-mix(in oklab,var(--pos) ${Math.round((t - .5) * 200)}%,var(--mid))`
  return `color-mix(in oklab,var(--mid) ${Math.round(t * 200)}%,var(--neg))`
}

/**
 * SVG の座標があふれないよう ±10000 ピクセルに収める。
 * @param v - 座標
 * @returns 収めた座標
 */
const clampPx = (v: number): number => Math.max(-1e4, Math.min(1e4, v))

/**
 * x 軸の目盛と縦の補助線の SVG を作る。
 * @param X - x を横の座標に変える関数
 * @param H - 図の高さ
 * @param W - 図の幅。520 未満なら目盛の数字を 1 つおきにする
 * @returns SVG の文字列
 */
const xAxis = (X: (x: number) => number, H: number, W: number): string => {
  const st = nice(hi - lo)
  let g = ''
  for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) {
    const px = X(v)
    g += `<line x1="${px}" x2="${px}" y1="${M.t}" y2="${H - M.b}" stroke="var(--rule)"/>`
    if (W >= 520 || Math.round(v / st) % 2 === 0) {
      g += `<text x="${px}" y="${H - 12}" text-anchor="middle">${Math.abs(v) < 1e-9 ? '0' : num(v)}</text>`
    }
  }
  return g
}

/**
 * 主図 (log₁₀|y| の曲線) を描く。線は cos θ の段階ごとに 1 本の path にまとめる。
 * @returns なし
 */
const draw1 = (): void => {
  const W = s1.clientWidth
  const H = s1.clientHeight
  if (!W || !H) return
  const pts = sample(W - M.l - M.r)
  const near = (hi - lo) * .01
  let y0 = 0
  let y1 = 0
  for (const p of pts) {
    if (isFinite(p.L) && Math.abs(p.x - 5) > near) {
      y0 = Math.min(y0, p.L)
      y1 = Math.max(y1, p.L)
    }
  }
  const pad = Math.max(1, (y1 - y0) * .06)
  y0 -= pad
  y1 += pad
  const X = (x: number) => M.l + (x - lo) / (hi - lo) * (W - M.l - M.r)
  const Y = (l: number) => M.t + (y1 - l) / (y1 - y0) * (H - M.t - M.b)
  geo1 = { X, Y, W, H }
  let g = xAxis(X, H, W)
  const st = Math.max(1, nice(y1 - y0))
  for (let v = Math.ceil(y0 / st) * st; v <= y1; v += st) {
    g += `<line x1="${M.l}" x2="${W - M.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/>`
    g += `<text x="${M.l - 8}" y="${Y(v) + 4}" text-anchor="end">10${sup(Math.round(v))}</text>`
  }
  g += `<line x1="${M.l}" x2="${W - M.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--sub)" stroke-dasharray="4 4"/>`
  if (lo < 5 && hi > 5) {
    g += `<line x1="${X(5)}" x2="${X(5)}" y1="${M.t}" y2="${H - M.b}" stroke="var(--sub)" stroke-dasharray="2 4"/>`
    g += `<text x="${X(5) + 6}" y="${M.t + 14}">x = 5</text>`
  }
  const paths = Array.from({ length: BINS + 1 }, () => '')
  let prev = -1
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1]
    const q = pts[i]
    if (!isFinite(p.L) || !isFinite(q.L) || (p.x - 5) * (q.x - 5) < 0) {
      prev = -1
      continue
    }
    const k = Math.round((Math.cos(q.t) + 1) / 2 * BINS)
    const seg = `L${X(q.x).toFixed(1)} ${clampPx(Y(q.L)).toFixed(1)}`
    paths[k] += k === prev ? seg : `M${X(p.x).toFixed(1)} ${clampPx(Y(p.L)).toFixed(1)}${seg}`
    prev = k
  }
  g += `<clipPath id="c1"><rect x="${M.l}" y="${M.t}" width="${W - M.l - M.r}" height="${H - M.t - M.b}"/></clipPath>`
  g += '<g clip-path="url(#c1)" class="curve" fill="none" stroke-width="2" stroke-linejoin="round">'
  paths.forEach((d, k) => {
    if (d) g += `<path d="${d}" style="stroke:${binColor(k)}"/>`
  })
  for (const x of [-8, 4, 6, 8]) {
    if (x >= lo && x <= hi) {
      g += `<circle cx="${X(x)}" cy="${Y(0)}" r="4.5" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>`
    }
  }
  if (xMin >= lo && xMin <= hi) {
    const cy = Y(logAbs(xMin))
    g += `<circle cx="${X(xMin)}" cy="${cy}" r="4.5" fill="var(--ink)"/>`
    g += `<text x="${X(xMin)}" y="${cy + 20}" text-anchor="middle">最小</text>`
  }
  g += '</g><g id="h1"></g>'
  s1.innerHTML = g
}

/**
 * 副図 (実部と虚部) を描く。mode が 'sym' なら対称な対数目盛、'unit' なら y / |y| を描く。
 * @returns なし
 */
const draw2 = (): void => {
  const W = s2.clientWidth
  const H = s2.clientHeight
  if (!W || !H) return
  const pts = sample(W - M.l - M.r)
  const near = (hi - lo) * .01
  let kExp = Infinity
  let top = 1
  for (const p of pts) {
    if (isFinite(p.L) && Math.abs(p.x - 5) > near) kExp = Math.min(kExp, p.L)
  }
  kExp = Math.floor(isFinite(kExp) ? kExp : 0)
  const f = (L: number, c: number): number => {
    if (mode === 'unit') return c
    if (!isFinite(L)) return c === 0 ? 0 : Math.sign(c) * 1e6
    return c === 0 ? 0 : symlog(L + Math.log10(Math.abs(c)), c, kExp)
  }
  const ser = pts.map(p => ({ x: p.x, re: f(p.L, Math.cos(p.t)), im: f(p.L, p.x < 5 ? Math.sin(p.t) : 0) }))
  if (mode === 'unit') top = 1.1
  else {
    for (const s of ser) {
      if (Math.abs(s.x - 5) > near) top = Math.max(top, Math.abs(s.re), Math.abs(s.im))
    }
  }
  const X = (x: number) => M.l + (x - lo) / (hi - lo) * (W - M.l - M.r)
  const Y = (v: number) => M.t + (top - v) / (2 * top) * (H - M.t - M.b)
  geo2 = { X, Y, W, H }
  let g = xAxis(X, H, W)
  const ticks = [0]
  if (mode === 'unit') ticks.push(1, -1)
  else {
    const st = Math.max(1, nice(top * (H < 300 ? 3 : 2)))
    for (let v = st; v <= top; v += st) ticks.push(v, -v)
  }
  for (const v of ticks) {
    let lab = num(v)
    if (mode !== 'unit' && v !== 0) lab = `${v < 0 ? '−' : ''}10${sup(Math.round(Math.abs(v) + kExp))}`
    const stroke = v === 0 ? 'var(--sub)' : 'var(--rule)'
    g += `<line x1="${M.l}" x2="${W - M.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${stroke}"/>`
    g += `<text x="${M.l - 8}" y="${Y(v) + 4}" text-anchor="end">${lab}</text>`
  }
  const path = (key: 're' | 'im') => ser.map((s, i) => {
    const brk = i === 0 || (ser[i - 1].x - 5) * (s.x - 5) < 0
    return `${brk ? 'M' : 'L'}${X(s.x).toFixed(1)} ${clampPx(Y(s[key])).toFixed(1)}`
  }).join('')
  g += `<clipPath id="c2"><rect x="${M.l}" y="${M.t}" width="${W - M.l - M.r}" height="${H - M.t - M.b}"/></clipPath>`
  g += `<g clip-path="url(#c2)" fill="none" stroke-width="2"><path d="${path('re')}" style="stroke:var(--s1)"/>`
  g += `<path d="${path('im')}" style="stroke:var(--s2)" opacity=".9"/></g>`
  const last = ser[ser.length - 1]
  if (W >= 420 && last) {
    g += `<text x="${W - M.r + 6}" y="${Math.min(H - M.b, Math.max(M.t + 10, Y(last.re) + 4))}">Re</text>`
    g += `<text x="${W - M.r + 6}" y="${Math.min(H - M.b, Math.max(M.t + 24, Y(last.im) + 18))}">Im</text>`
  }
  g += '<g id="h2"></g>'
  s2.innerHTML = g
  $('cap2').textContent = mode === 'unit'
    ? '縦軸は y を |y| で割った値（cos θ と sin θ）です。大きさは上の図で読み、ここでは向きだけを見ます。'
    : `縦軸は sign(v)·log₁₀(1 + |v| / 10${sup(kExp)}) です。目盛の数は、その高さの値のおおよその大きさです。`
}

/**
 * x の位置に縦線と点を描き、読み取り欄に値を出す。
 * @param x - x の値
 * @returns なし
 */
const show = (x: number): void => {
  cur = x
  $('rx').textContent = num(x)
  $('ry').textContent = fmtY(x)
  $('ra').textContent = sci(logAbs(x))
  $('rt').textContent = fmtTheta(x)
  const marks: [Geo | null, string, number | null][] = [[geo1, 'h1', logAbs(x)], [geo2, 'h2', null]]
  for (const [geo, id, yv] of marks) {
    const el = document.getElementById(id)
    if (!geo || !el) continue
    const px = geo.X(x)
    let h = `<line x1="${px}" x2="${px}" y1="${M.t}" y2="${geo.H - M.b}" stroke="var(--ink)" stroke-width="1"/>`
    if (yv !== null && isFinite(yv)) {
      h += `<circle cx="${px}" cy="${clampPx(geo.Y(yv))}" r="5" fill="var(--ink)" stroke="var(--bg)" stroke-width="2"/>`
    }
    el.innerHTML = h
  }
}

/**
 * 両方の図を描き直し、読み取りの位置を保つ。
 * @returns なし
 */
const drawAll = (): void => {
  draw1()
  draw2()
  show(cur ?? defaultX())
}

/**
 * 表示範囲を変える。範囲は ±50 に収め、ブラウザに保存する。
 * @param a - x の最小
 * @param b - x の最大
 * @returns なし
 */
const setRange = (a: number, b: number): void => {
  if (!(isFinite(a) && isFinite(b)) || b - a < .01) return
  lo = Math.max(-50, a)
  hi = Math.min(50, b)
  cur = null
  loInput.value = String(lo)
  hiInput.value = String(hi)
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-r]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.r === `${lo},${hi}`))
  }
  try {
    localStorage.setItem('pg-range', JSON.stringify([lo, hi]))
  } catch (e) {}
  drawAll()
}

/**
 * 副図の縦軸の種類を変える。
 * @param m - 縦軸の種類
 * @returns なし
 */
const setMode = (m: Mode): void => {
  mode = m
  $('mSym').setAttribute('aria-pressed', String(m === 'sym'))
  $('mUnit').setAttribute('aria-pressed', String(m === 'unit'))
  draw2()
  show(cur ?? defaultX())
}

/**
 * 図の上のポインタの位置から x を求めて show に渡すようにする。
 * @param svg - 対象の図
 * @param getGeo - その図の座標変換を返す関数
 * @returns なし
 */
const track = (svg: SVGSVGElement, getGeo: () => Geo | null): void => {
  const move = (e: PointerEvent) => {
    const geo = getGeo()
    if (!geo) return
    const r = svg.getBoundingClientRect()
    const px = Math.max(M.l, Math.min(geo.W - M.r, e.clientX - r.left))
    show(lo + (px - M.l) / (geo.W - M.l - M.r) * (hi - lo))
  }
  svg.addEventListener('pointermove', move)
  svg.addEventListener('pointerdown', move)
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-r]')) {
  btn.addEventListener('click', () => {
    const [a, b] = (btn.dataset.r ?? '').split(',').map(Number)
    setRange(a, b)
  })
}
for (const input of [loInput, hiInput]) {
  input.addEventListener('change', () => setRange(parseFloat(loInput.value), parseFloat(hiInput.value)))
}
$('mSym').addEventListener('click', () => setMode('sym'))
$('mUnit').addEventListener('click', () => setMode('unit'))
track(s1, () => geo1)
track(s2, () => geo2)
$('f1').addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  e.preventDefault()
  const st = (hi - lo) / 200
  show(Math.max(lo, Math.min(hi, (cur ?? defaultX()) + (e.key === 'ArrowRight' ? st : -st))))
})
$<HTMLTableElement>('tbl').tBodies[0].innerHTML = [-10, -8, 0, 3, 4, 4.5, 5.5, 6, xMin, 7.5, 8, 9].map(x => (
  `<tr><td>${num(x)}</td><td>${fmtY(x)}</td><td>${sci(logAbs(x))}</td><td>${kindOf(x)}</td></tr>`
)).join('')
const ro = new ResizeObserver(() => drawAll())
ro.observe(s1)
ro.observe(s2)
setRange(lo, hi)

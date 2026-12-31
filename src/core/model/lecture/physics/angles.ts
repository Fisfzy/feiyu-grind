/** 只在 π/4 的整倍数用精确的象限关系。与 0 很接近的小角度仍按原值求。
 * 例如两支等幅波相差 π 时正好相消，π−0.00001 时仍有余量。
 * 对很大的相位不外推舍入容差，交还标准库做参数约化。 */
const octant = (a: number) => {
  if (Math.abs(a) > 4096) return -1
  const q = a / (Math.PI / 4), k = Math.round(q)
  return (k !== 0 || a === 0) && Math.abs(q - k) <= 2 * Number.EPSILON * Math.abs(q) ? k & 7 : -1
}
const h = Math.SQRT1_2
const values = [0, h, 1, h, 0, -h, -1, -h]
export function sinRad(a: number): number {
  const k = octant(a)
  return k < 0 ? Math.sin(a) : values[k]!
}
export function cosRad(a: number): number {
  const k = octant(a)
  return k < 0 ? Math.cos(a) : values[(k + 2) & 7]!
}

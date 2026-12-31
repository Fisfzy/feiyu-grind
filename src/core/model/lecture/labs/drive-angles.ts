// 数学正向为逆时针，角度统一用度。只把恰在坐标轴上的点归零，保留换向前后两侧。
export const rad=Math.PI/180
export function cosD(a:number){
  return a%180===90||a%180===-90?0:Math.cos(a*rad)
}
export function sinD(a:number){
  return a%180===0?0:Math.sin(a*rad)
}
export const wrap=(a:number)=>a%360<0?360+a%360:a%360

// 取略大于最大幅值的整刻度，同一组正负量共用一个对称轴。
export function symmetric(peak:number,floor=1){
  const top=Math.max(floor,Math.abs(peak)*1.15),unit=10**(Math.floor(Math.log10(top))-1)
  const max=Number((Math.ceil(top/unit)*unit).toPrecision(6))
  return {min:-max,max,start:0,step:unit/10}
}

import {vtPerKelvin} from './starlight-carriers.js'

// 室温硅的教学近似。密度以 cm⁻³ 计，kT 的 eV 数值等于热电压的 V 数值。
export const ni=1e10,thermal=300*vtPerKelvin
const sup='⁰¹²³⁴⁵⁶⁷⁸⁹'
export function density(x:number,precision=3){
  if(!x)return '0'
  const [a,b]=Math.abs(x).toExponential(precision-1).split('e')
  const power=String(Number(b)).replace(/[\d-]/g,s=>s==='-'?'⁻':sup[Number(s)]!)
  return (x<0?'−':'')+(Number(a)===1?'':Number(a)+'×')+'10'+power
}

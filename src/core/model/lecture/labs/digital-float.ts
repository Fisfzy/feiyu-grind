import { domain } from '../physics/controls.js'
import type { Params } from './lab-kit.js'
import { ctl, lab, stop } from './lab-kit.js'

// C18. 用 binary64 最小正数 2⁻¹⁰⁷⁴ 作整数单位。存入的两数相加时先不舍入，再与相邻格精确比较。
function bits(x:number) {
  const bytes=new DataView(new ArrayBuffer(8))
  bytes.setFloat64(0,x)
  return bytes.getBigUint64(0)
}
function adjacent(x:number,up:boolean) {
  if(!x)return up?Number.MIN_VALUE:-Number.MIN_VALUE
  const bytes=new DataView(new ArrayBuffer(8))
  bytes.setBigUint64(0,bits(x)+((x>0)===up?1n:-1n))
  return bytes.getFloat64(0)
}
const fraction=(1n<<52n)-1n
export function units(x:number) {
  const word=bits(x),mantissa=word&fraction,e=word>>52n&2047n
  return (x<0?-1n:1n)*(e===0n?mantissa:(mantissa+fraction+1n)<<(e-1n))
}
export function exactRatio(x:number) {
  const n=units(x)
  if(!n)return '0'
  const d=1n<<1074n,lsb=n&-n,div=lsb<d?lsb:d
  return String(n/div)+(div===d?'':'/'+(d/div))
}
function decimalParts(n:number):[bigint,number]{
  const [mantissa,exponent]=String(n).toLowerCase().split('e'), [whole,rest='']=mantissa!.split('.')
  return [BigInt(whole+rest),Number(exponent??0)-rest.length]
}
/** 入口已是 number，原题的小数按其往返无损的最短十进制串解释，不能声称还原了原始输入串。 */
export function decimalSum(a:number,b:number) {
  const [u,i]=decimalParts(a),[v,j]=decimalParts(b),e=Math.min(i,j)
  const n=u*10n**BigInt(i-e)+v*10n**BigInt(j-e)
  if(!n)return '0'
  if(e>=0)return String(n*10n**BigInt(e))
  const str=String(n<0?-n:n).padStart(1-e,'0')
  return (n<0?'-':'')+(str.slice(0,e)+'.'+str.slice(e)).replace(/0+$/,'').replace(/\.$/,'')
}
export function binarySum(p:Params){
  const a=p.a!,b=p.b!,result=a+b,raw=units(a)+units(b),chosen=units(result),exact=raw===chosen
  const low=raw<chosen?adjacent(result,false):result,high=raw<chosen?result:adjacent(result,true)
  const dl=raw-units(low),dr=units(high)-raw
  const tail=(n:number)=>bits(n).toString(2).padStart(64,'0').slice(-8)
  return {a,b,raw,chosen,result,exact,low,high,half:dl===dr,f:Number((dl<<40n)/(dl+dr))/2**40,
    lowBits:tail(low),highBits:tail(high),target:decimalSum(a,b),dl,dr}
}

function note(p:Params,t:number,zh:boolean) {
  if(t<1)return zh?'先把输入按最短十进制写法相加。':'Add the shortest decimal spellings first.'
  if(t<2)return zh?'现在看存入的两个数。分数是精确的。':'Inspect the stored values as exact fractions.'
  if(t<3)return zh?'竖线标出两个已存值相加、还没舍入的位置。':'The marker locates the exact sum of the stored inputs before rounding.'
  const a=binarySum(p)
  return a.half?(zh?'正好在中间，取末位为 0 的那个。':'Exactly halfway. Choose the neighbor ending in bit 0.'):
    a.exact?(zh?'已存的两个数相加正好落在格上。':'The sum of the stored inputs lands exactly on a grid point.'):
      (zh?'取离竖线更近的格。':'Round to the nearer grid point.')
}
export const floatModels={floating:lab({
  inline:['tie','rounded'],
  cue:/浮点(?:数|误差|运算|精度|舍入)|0\.1\s*\+\s*0\.2|IEEE\s*754|binary64|floating[- ]point/i,
  title:['浮点数与舍入 · binary64','Floating-point addition in binary64'],
  why:['0.1 和 0.2 相加，误差是最后一次加法才出现的吗？','When adding 0.1 and 0.2, does the error first appear at the addition?'],
  controls:['a','b'].map((k,i)=>domain(ctl(k,'输入 '+k,'Input '+k,-1,1,i?.2:.1,.01),-1e12,1e12)),
  compare:['a',.3,.1],duration:3,
  fields:[['decimal','十进制和','Decimal sum'],['a','存入 a','Stored a'],['b','存入 b','Stored b'],['rounded','加法结果','Rounded sum'],['tie','正好一半','Halfway']],
  data:(p,t,zh)=>{const a=binarySum(p)
    return [a.target,t>=1?exactRatio(a.a):'—',t>=1?exactRatio(a.b):'—',t>=3?String(a.result):'—',t>=2?(zh?(a.half?'是':'否'):(a.half?'Yes':'No')):'—']},
  marks:()=>[stop('store','存入','Store',1),stop('between','舍入前','Before rounding',2),stop('round','舍入后','Rounded',3)],
  frame:(_,t)=>Math.floor(t)+' / 3',
  hint:['点 0.3 换掉左边的 0.1，观察两个输入的偏差会不会抵消。','Replace 0.1 with 0.3. Can the two representation errors cancel?'],
  note,feedback:note,
  assume:['IEEE 754 binary64，就近舍入，中点取偶。十进制按收到数值的最短往返写法。加法前用 2⁻¹⁰⁷⁴ 做单位精确对齐。忽略零的符号。','IEEE 754 binary64, nearest with ties to even. Decimal inputs use shortest round-trip strings. Align exactly in units of 2⁻¹⁰⁷⁴. Ignore signed zero.'],
  caption:['放大相邻 2 个可表示数。位串只列最低 8 位。','Two neighboring representable numbers enlarged. Only the low 8 bits are shown.'],
  source:'Python tutorial 15 · Floating-Point Arithmetic. Oracle Numerical Computation Guide · IEEE Arithmetic',
})}

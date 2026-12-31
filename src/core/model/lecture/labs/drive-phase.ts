// A、B、C 相轴电角依次为 0°、120°、240°。三线平衡绕组，幅值不变的 Clarke 约定。
export type Phases=[number,number,number]
export const phaseNames=['A','B','C'] as const
export const clarke=([a,b,c]:Phases)=>({alpha:(2*a-b-c)/3,beta:(b-c)/Math.sqrt(3)})

// 等大反向两项相消时去掉最后几位浮点误差，独立的微小电流仍保留。
export function projection(x:number,y:number){
  return Math.abs(x+y)<=8*Number.EPSILON*(Math.abs(x)+Math.abs(y))?0:x+y
}
export const phases=(alpha:number,beta:number):Phases=>
  [alpha,projection(-alpha,Math.sqrt(3)*beta)/2,projection(-alpha,-Math.sqrt(3)*beta)/2]

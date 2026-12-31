import type {Collection} from './definitions.js'
import {lab,type Params,pick,stop,tex,type Text} from './lab-kit.js'

export const people=['a','b','c']
const days:Text[]=[['无','None'],['周一','Mon'],['周二','Tue'],['一和二','Mon, Tue'],['周三','Wed'],['一和三','Mon, Wed'],['二和三','Tue, Wed'],['全有空','All three']]
export function meeting(p:Params,t:number){
  const rows=people.map(v=>p[v]!),k=Math.floor(t/2)
  const common=rows.slice(0,k).reduce((u,r)=>u&r,7)
  const each=rows.slice(0,k).filter(r=>r>0).length
  const witness=rows.map(r=>[0,1,2].find(j=>r&(1<<j))??-1)
  return {rows,common,each,k,witness,count:[0,1,2].filter(i=>common&(1<<i)).length}
}

// 前缀语法。每个符号占 2 位，数字常量加起止符。全程保留十进制字串，不丢长整数的末位。
// 11 否定，12 可证谓词，13 对角化函数，14 唯一的自由变量，15 和 16 是数字起止，20..29 是各数位。
export function numeralCode(n:string){
  return ['15',...[...n].map(c=>'2'+c),'16'].join('')
}
export function substitution(p:Params){
  const prefix=p.neg?'1112':'12'
  const beta=prefix+'1314'
  const chosen=[beta,prefix+'14','11'+prefix+'14'][p.fill!]!
  const sentence=beta.slice(0,-2)+numeralCode(chosen)
  const reference=chosen.slice(0,-2)+numeralCode(chosen)
  return {prefix,beta,chosen,sentence,reference,fixed:sentence===reference}
}
export const logical:Collection={
  quantifiers:lab({
    cue:/谓词逻辑|量词(?:顺序|交换|次序|嵌套|的顺序)?|全称和存在|predicate logic|^quantifiers?$|quantifier (?:order|scope)|nested quantifiers?|order of quantifiers?/i,
    title:['谓词逻辑与量词顺序','Predicate logic and quantifier order'],
    why:['每个人都能来一天，能不能找一天让所有人一起到？','Everyone can come on some day. Can all of them come on the same day?'],
    controls:people.map((key,j)=>pick(key,'ABC'[j]+' 有空','ABC'[j]+' available',days,[3,6,5][j])),
    duration:6,compare:['a',7,3],
    fields:[['together','当前共同日期数','Common days so far','',0],['some','有空的人','Available people','',0],['every','每人至少一天','Each has a day'],['one','存在共同一天','One day for all']],
    data:(p,t,zh)=>{
      const a=meeting(p,t),yes=(v:boolean)=>a.k<3?'—':v?zh?'真':'True':zh?'假':'False'
      return [a.k?a.count:'—',a.each,yes(a.each===3),yes(!!a.common)]
    },
    inline:['together','some','every','one'],
    marks:()=>[stop('start','看安排','Schedule',0),stop('one','看 A','Read A',2),stop('two','比 A、B','A and B',4),stop('end','加上 C','Add C',6)],
    frame:(_,t)=>Math.floor(t/2)+' / 3',
    hint:['点格子改可用日期。每行挑一天，再看有没有一整列都可选。','Toggle a cell. Choose a day per row. Look for a full column.'],
    note:(p,t,zh)=>{
      const a=meeting(p,t)
      if(a.k<3)return zh?'按行选，日期可以随人改变。一起开会就得保留所有已看过的人都有空的日期。':'Individual choices can vary. A shared date must survive every row checked so far.'
      if(!a.common&&a.each===3)return zh?'每行都有勾，但每列都缺人。把存在量词移到前面，就要求同一个日期。':'Every row has a check. Every column misses someone. Putting “there exists” first requires one shared day.'
      return a.common?(zh?'找到了共同日期，各人当然也都有一天。反过来就未必。':'A common day gives each person a day. The converse can fail.'):(zh?'有人哪天都不行。两个说法这次都不成立。':'Someone has no day. Both statements fail here.')
    },
    assume:['3 个人和 3 天。R(x,y) 表示 x 在 y 有空。白板的小例子能反驳普遍等价，但不能替一般命题作证明。','Three people and three days. R(x,y) means person x is free on day y. A finite counterexample refutes general equivalence.'],
    caption:['点格子改时间。圈出的是每行最早的可用日期，底下看列。','Toggle availability. Circles mark the first choice per row. Check columns below.'],
    math:[tex`\forall x\,\exists y\ R(x,y)`,tex`\exists y\,\forall x\ R(x,y)`],
    source:'Stony Brook Discrete Mathematics · Predicate Logic and quantifier order',
  }),
  godel:lab({
    cue:/哥德尔(?:第?一|的)?不完备|哥德尔(?:数|编号|编码)|对角引理|g[oö]del(?:['’]s)? (?:first )?(?:incompleteness|number|encoding)|diagonal lemma|fixed.point lemma/i,
    title:['哥德尔不完备与对角引理','Gödel incompleteness and the diagonal lemma'],
    why:['把一句话的编号填回去就能自指吗？到底该填哪条式子的编号？','Which formula’s number must we insert to make the resulting sentence refer to itself?'],
    controls:[pick('fill','代入哪条的编号','Code to insert',[['模板 β','Template β'],['原条件 φ','Property φ'],['再取反 ¬φ','Negate φ']],1),
      pick('neg','原条件 φ','Property',[['可证','Provable'],['不可证','Unprovable']],1)],
    duration:8,compare:['fill',0,1],
    fields:[['same','编号相同','Same code'],['input','模板编号','Template code'],['given','实际填入','Inserted number'],['length','成句编码位数','Sentence code digits','',0],
      ['claim','这句话在说','Statement']],
    inline:['same','input','given'],
    data:(p,t,zh)=>{const a=substitution(p)
      return [t<8?'—':a.fixed?zh?'是':'Yes':zh?'否':'No',a.beta,a.chosen,t<4?'—':a.sentence.length,
        t<8||!a.fixed?'—':p.neg?(zh?'我在 T 中不可证':'I have no proof in T'):(zh?'我在 T 中可证':'I have a proof in T')]},
    marks:()=>[stop('start','原条件','Property',0),stop('template','给模板编号','Code template',2),stop('fill','代入','Substitute',4),stop('diag','算所指编号','Compute reference',6),stop('end','核对自指','Compare',8)],
    hint:['自己选给模板填什么数。核对形成的新句编号和句子谈到的编号，再分清自指和可证。','Choose an input. Compare the sentence code to the number it refers to. Keep self-reference separate from provability.'],
    note:(p,t,zh)=>{
      const a=substitution(p)
      if(t<4)return zh?'d(n) 把编号 n 所指模板的自由变量换成数字 n，再给所得句子编号。先给带空位的模板编号。':'d(n) substitutes the numeral n into the open formula numbered n and codes the result. Start with a template.'
      if(t<8||!a.fixed)return zh?'上面始终对 β 填空。下面先按填入的编号找到模板，再把这个数填进去。比较得到的两个编号。':'Above, always fill β. Below, decode the chosen number and fill that template with the number itself. Compare the codes.'
      return p.neg?(zh?'这句说自己在 T 中不可证。T 若一致且算术足够强，就证不出它。要排除它的否定，哥德尔原论证还用到 ω 一致性。':'The sentence says it has no T-proof. Consistency blocks its proof in a suitable T. Gödel’s original argument against disproof uses ω-consistency.'):
        (zh?'换成“可证”也能搭出自指。只有编号相同这一步，推不出不完备。':'“Provable” can also refer to itself. Matching codes alone does not give incompleteness.')
    },
    assume:['T 可有效公理化并包含足够算术，Prov 表示其通常的可证谓词。演示对角引理的代入，原论证排除否定可用 ω 一致。编号为自定前缀记法，不执行证明搜索。','Effectively axiomatized T with enough arithmetic and its standard provability predicate. Original non-refutability follows with ω-consistency. Custom prefix coding illustrates substitution only.'],
    caption:['符号码用 2 位。d 是替换后再编号。等号只核对编号。','Two digits per symbol. d codes a substitution. Compare codes only.'],
    source:'Stanford Encyclopedia of Philosophy · Gödel’s Incompleteness Theorems, sections 2–3',
  }),
}

import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {draws} from './statistics.js'

const seed=()=>domain(ctl('seed','演示种子','Replay seed',1,99,17,1,'',true),0,4294967295)
const rounds=()=>domain(ctl('rounds','独立轮数','Independent rounds',1,10,3,1,'',true),1,32)
const trials=(p:Params,t:number)=>Math.floor(p.rounds!*t/6+1e-9)
const checkpoints=(p:Params)=>[stop('start','尚未开始','Before',0),
  ...(p.rounds!>1?[stop('one','第 1 轮','First round',6/p.rounds!)]:[]),stop('end','最后一轮','Last round',6)]

// 相同递推和计算顺序，只改变逻辑行到物理行的映射。每次只读上一行和当前行左边。
export const words=[['ABACAB','BACB'],['ABACAB','DDDD'],['ABACAB','ABAC']] as const
export function lengthTrace(p:Params,t:number){
  const [a,b]=words[p.words!]!,w=b.length+1,h=p.roll?2:a.length+1
  const n=Math.floor((w-1)*a.length*t/6+1e-9)
  const store=Array.from({length:h},()=>Array<number|null>(w).fill(null))
  const rowNames=Array<number|null>(h).fill(null)
  store[0]!.fill(0);rowNames[0]=0
  let row=0,col=0,value=0,match=false
  for(let step=0;step<n;step++){
    row=1+Math.floor(step/b.length);col=1+step%b.length
    const r=row%h,prev=store[(row-1)%h]!,cur=store[r]!
    if(col===1){rowNames[r]=row;cur.fill(null);cur[0]=0}
    match=a[row-1]===b[col-1]
    value=match?prev[col-1]!+1:Math.max(prev[col]!,cur[col-1]!)
    cur[col]=value
  }
  return {a,b,w,h,n,row,col,value,match,store,rowNames,slots:w*h,position:row%h}
}

// 仅用两个固定的课本小整数，轨迹是标准正向判定。随机种子只为重放，理论界以独立均匀取样为前提。
export function primeDemo(p:Params,t:number){
  const n=p.number?15:17,k=trials(p,t),rng=draws(p.seed!)
  let d=n-1,s=0
  while(d%2===0){d/=2;s++}
  const rows=Array.from({length:k},()=>{
    const a=2+Math.floor(rng()*(n-3))
    let v=1
    for(let i=0;i<d;i++)v=v*a%n
    const residues=[v]
    let pass=v===1||v===n-1
    for(let j=1;j<s&&!pass;j++){
      v=v*v%n;residues.push(v);pass=v===n-1
    }
    return {a,residues,pass}
  })
  return {k,n,d,s,rows,rejected:rows.some(r=>!r.pass),limit:4**-k}
}

export function balls(p:Params,t:number){
  const k=trials(p,t),rng=draws(p.seed!),rows=Array.from({length:k},()=>{
    const switched=rng()>.5,blind=rng()>.5
    const answer=p.sees?switched:blind
    return {switched,answer,correct:answer===switched}
  })
  return {k,rows,all:rows.every(v=>v.correct),count:rows.filter(v=>v.correct).length,blind:2**-k}
}
export const protocols:Collection={
  randspace:lab({
    cue:/空间复杂度|滚动数组|线性空间动态规划|随机化算法|随机算法|素性检验|米勒.{0,3}拉宾|Miller.?Rabin|space complexity|randomi[sz]ed algorithm|rolling array|primality test/i,
    title:['空间复杂度、随机化算法与 Miller–Rabin','Space complexity and randomized algorithms, Miller–Rabin'],
    why:['两种填表方法都算了 24 格，内存一样大吗？随机检验做 3 轮，误判上界能降到多少？','Both table methods evaluate 24 cells. Do they need equal memory? How does a randomized test change over three rounds?'],
    controls:[pick('case','对照','Case',[['占用空间','Space'],['随机检验','Primality']]),
      pick('roll','保存方式','Storage',[['整张表','Full table'],['轮换两行','Two rows']]),
      pick('words','第 2 串','Second string',[['BACB','BACB'],['DDDD','DDDD'],['ABAC','ABAC']]),
      pick('number','固定算例','Number',[['17','17'],['15','15']]),rounds(),seed()],
    duration:6,primary:'roll',compare:p=>p.case?{...p,rounds:p.rounds===1?3:1}:{...p,roll:1-p.roll!},
    fields:[['slots','预留表格','Reserved cells','',0],['steps','已算内格','Evaluated cells','',0],
      ['length','当前格公共子序列长度','Current LCS length','',0],['bound','固定奇合数通过全部轮的概率上界','All-pass bound for a fixed odd composite','%',6],
      ['result','本例累计结果','Decision']],
    data:(p,t,zh)=>{
      if(!p.case){const a=lengthTrace(p,t);return [a.slots,a.n,a.value,'—','—']}
      const b=primeDemo(p,t)
      return ['—','—','—',100*b.limit,!b.k?'—':b.rejected?zh?'合数':'Composite':zh?'通过本轮样本':'Passed samples']
    },
    inline:['slots','steps','bound','result'],
    marks:p=>p.case?checkpoints(p):[stop('start','起点','Start',0),stop('two','算完两行','Two rows',2),stop('reuse','第 3 行首格','First cell, row 3',2.25),stop('end','填完','Done',6)],
    frame:(p,t)=>p.case?trials(p,t)+' / '+p.rounds:lengthTrace(p,t).n+' / 24',
    hint:['切换整张表和两行，看上一行是否够用。随机检验中点小整数，区分一次结果和重复检验的概率界。','Toggle full and rolling storage. In the other case select a small integer and compare one result with the repeated-test bound.'],
    note:(p,t,zh)=>p.case?(primeDemo(p,t).rejected?(zh?'已经得到合数判定。再放几轮只为核对，实际可以停下。':'Already composite. Further rounds are for comparison only.'):
      (zh?'上界假定先固定一个奇合数，再独立均匀抽底。不能倒过来当成通过后它是合数的概率。':'The bound fixes an odd composite first, then draws independent bases. It is not a posterior probability.')):
      p.roll?(zh?'第 i 行只用第 i−1 行和本行左边。抹掉更早的行仍能算长度，但不能按原表直接回溯。':'Only the preceding row and current left cell matter. Earlier rows may be erased for length, at the cost of direct traceback.'):
      (zh?'每格比较两个前缀。末字相同，左上加 1。不同就取左边和上面较大的值。':'Compare prefixes. Equal last symbols use the diagonal plus one. Otherwise use the larger neighbor above or left.'),
    assume:['最长公共子序列只求长度，计预留数值格，含边界。另用 15、17 示范标准 Miller–Rabin 正向检验。种子供重放，理论误差界假设独立均匀随机。','LCS length only, counting reserved numeric cells with borders. Standard forward Miller–Rabin demonstration on 15 and 17. Seeded replay. The bound assumes independent uniform draws.'],
    caption:['先看所需格数，再独立看随机检验。','Cell count and randomized testing are separate examples.'],
    math:[tex`S_{\rm full}=(m+1)(n+1),\quad S_{\rm rolling}=2(n+1)`,tex`P(\text{all pass}\mid\text{fixed odd composite})\le 4^{-k}`],
    source:'Stanford CS161 DP II, LCS space · Cornell CS482 Miller–Rabin · UC San Diego CSE 200',
  }),
  challenge:lab({
    cue:/零知识(?:证明|协议|交互)|交互式证明|重复挑战|zero.knowledge proof|interactive proof|soundness amplification/i,
    title:['零知识证明的重复挑战','Repeated challenges in a zero-knowledge proof'],
    why:['隔着挡板换过位置，回答对 1 次就能说明分得出两个球吗？','A hidden swap and one correct answer. Does that show the balls can be distinguished?'],
    controls:[rounds(),pick('sees','回答者','Responder',[['看不出差别','Blind'],['看得出差别','Can tell']]),seed()],
    duration:6,compare:['sees',1,0],primary:'rounds',
    fields:[['blind','盲答全对概率','Blind all-correct probability','%',6],['correct','本次答对轮数','Correct this run','',0],
      ['seen','已问轮数','Rounds','',0],['complete','是否全对','All correct']],
    data:(p,t,zh)=>{const a=balls(p,t)
      return [100*a.blind,a.count,a.k,!a.k?'—':a.all?zh?'全对':'Yes':zh?'有错':'No']},
    inline:['correct','seen','blind'],
    marks:checkpoints,frame:(p,t)=>trials(p,t)+' / '+p.rounds,
    forecast:{at:'end',label:'盲答全对概率',en:'Blind all-correct probability',unit:'%',direct:true,
      scale:()=>({min:0,max:100,step:.01,start:50}),read:(p,t)=>100*balls(p,t).blind,
      explain:(_,__,zh)=>zh?'每轮重新随机决定换不换。前面全答对的情况下，下一轮盲答仍只有一半机会。':'Each swap decision is fresh. Even after all previous successes, a blind answer has probability one half.'},
    given:(p,zh)=>zh?'两球只有颜色不同。每轮独立抛公平硬币决定换不换，共 '+p.rounds+' 轮。':'Two balls differ only in color. A fresh fair coin chooses swap or stay for each of '+p.rounds+' rounds.',
    hint:['切换回答者，看同一批换球记录。答对几次和全部答对的理论概率分开读。','Switch responders on the same swaps. Compare observed answers with the theoretical chance of a perfect blind run.'],
    note:['验证者知道自己有没有交换。能区分的人只需报换没换，不必说出颜色。屏幕为教学揭开记录。','The verifier knows each swap. The responder reports only whether it changed, never a color. The lesson shows the audit record.'],
    assume:['理想双色球思想实验，除颜色外完全相同。每次从同一起点独立选择，显示诚实验证者的记录。这里只核对概率，不替代一般零知识证明。','Idealized two-color balls identical otherwise. Independent swaps from a common start. Honest-verifier transcript. This illustrates soundness only.'],
    caption:['⇄ 表示交换，＝ 表示保持原位。','⇄ means swap. ＝ means stay.'],
    math:[tex`P(\text{all correct by chance})=(1/2)^k`],
    source:'UCLA Math Circle · Zero Knowledge Proofs, problem 1',
  }),
}

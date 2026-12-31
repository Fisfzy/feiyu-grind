import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,type Text} from './lab-kit.js'
import {completion,film,type Page} from './step-film.js'

// Public task: accept a quantity iff it is at least the cutoff. A synthetic revision
// changes >= to >. Tests at either side cover both outcomes and miss equality.
export function trialCases(p:Params,rev:number){
  const n=p.limit!,first=p.bug!,values=p.edge?[n-1,n+1,n]:[n-1,n+1]
  return values.map(x=>{
    const result=rev>=first?x>n:x>=n
    return {x,result,expected:x>=n,pass:result===(x>=n)}
  })
}
type CheckRun=Page&{tested:number;good:number;bad:number|null;results:ReturnType<typeof trialCases>;identified:boolean}
export function bisectRevisions(p:Params){
  let good=0,bad:number|null=null
  const rows:CheckRun[]=[]
  function step(tested:number,line:Text,mark?:Page['mark'],identified=false){
    rows.push({tested,line,good,bad,results:trialCases(p,tested),identified,...(mark?{mark}:{})})
  }
  step(0,['规则要求等于门槛也通过。第 0 版按规则处理。','Equality must pass. Revision zero follows the rule.'])
  if(trialCases(p,8).every(v=>v.pass)){
    step(8,['两条分支都走过了，仍没检查等于门槛时会怎样。没有失败样例就不能二分。','Both branches ran but equality was never tested. No failing endpoint for bisection.'],completion('都通过','All green'))
  }else{
    bad=8
    step(8,['只有门槛上的输入报错。用这个样例定位首次失败。','Only the exact cutoff fails. Use this example for bisection.'],['found','查到失败','Failure'])
    while(bad-good>1){
      const rev:number=Math.floor((good+bad)/2)
      if(trialCases(p,rev).every(v=>v.pass))good=rev
      else bad=rev
      step(rev,rev===good?['中间版通过，新下界移到这里。','The middle passes. Move the good end here.']:
        ['中间版失败，把它当成新的失败上界。','This revision fails. Move the bad end here.'])
    }
    step(bad,['好坏两版相邻，右侧就是第 1 个失败版本。','Passing and failing endpoints are adjacent. The right one fails first.'],completion('首个失败','First bad'),true)
  }
  return rows
}
export const testFilm=film(bisectRevisions)

// Self-contained commit DAG. Each string represents the contents of two independent files.
// A→B→C is the topic, A→D the main line. E and F replay the two topic changes on D.
export type Revision='A'|'B'|'C'|'D'|'M'|'E'|'F'
type Commit={id:Revision;parents:Revision[];files:string}
type Graph=Page&{nodes:Commit[];head:Revision;main:Revision;index:string;work:string}
export function graphSteps(p:Params){
  let head:Revision='A',main:Revision='A',index='00',work=index
  const nodes:Commit[]=[{id:'A',parents:[],files:'00'}],rows:Graph[]=[]
  const record=(line:Text,mark?:Page['mark'])=>rows.push({head,main,nodes:nodes.slice(),index,work,line,...(mark?{mark}:{})})
  const add=(id:Revision,parents:Revision[],files:string)=>nodes.push({id,parents,files})
  const set=(id:Revision)=>{head=id;work=index=nodes.find(n=>n.id===id)!.files}
  record(['两条分支都指向 A。两位数字表示两个文件的版本。','Both branches point to A. The two digits denote versions of two files.'])
  add('B',['A'],'10');set('B')
  record(['在主题分支提交第 1 个文件的改动，主分支仍指 A。','Commit a change to file one on the topic branch. Main still points at A.'])
  add('C',['B'],'20');set('C')
  add('D',['A'],'01');main='D'
  record(['主题分支走到 C，主分支改了另一个文件，走到 D。','Topic reaches C. Main changes the other file and reaches D.'],['split','分叉','Diverged'])
  const end=completion('操作后','After')
  if(p.action===0){
    add('M',['C','D'],'21');set('M')
    record(['在主题分支合并主分支。新提交 M 有两个父节点，主分支指针还在 D。','Merge main into topic. M has two parents. Main still names D.'],end)
  }else if(p.action===1){
    add('E',['D'],'11');set('E')
    record(['从 D 重放 B 的改动，结果是新提交 E。灰色的旧提交还留在图中。','Replay the change from B on D as a new E. Old commits remain visible in gray.'])
    add('F',['E'],'21');set('F')
    record(['再重放 C 成 F。和合并得到的文件相同，父节点与提交身份不同。','Replay C as F. Files match the merge result. Parents and identities differ.'],end)
  }else{
    head='B'
    if(p.action!>=3)index='10'
    if(p.action===4)work='10'
    record(p.action===2?['soft 只把主题分支移到 B，暂存区和工作区保留 C 的内容。','Soft moves the branch to B. Index and files keep C content.']:
      p.action===3?['mixed 还会让暂存区跟 B 一致。工作区保留 C 的内容。','Mixed also updates the index to B. Worktree content stays at C.']:
      ['本例中 hard 还把已跟踪的文件换成 B 的内容。只在纸上演算。','Hard also restores tracked files from B in this diagram. No disk operations.'],end)
  }
  return rows
}
export function reachable(nodes:Commit[],head:Revision,main:Revision){
  const seen=new Set<Revision>()
  function visit(key:Revision){
    if(seen.has(key))return
    seen.add(key)
    nodes.find(n=>n.id===key)!.parents.forEach(visit)
  }
  visit(head);visit(main)
  return seen
}
export const graphFilm=film(graphSteps)
export const quality:Collection={
  testcut:lab({
    inline:['cover','fails','first'],
    title:['测试覆盖率与版本二分','Test coverage and revision bisection'],
    cue:/覆盖.{0,4}版本二分|测试覆盖率|分支覆盖|代码覆盖率|边界值测试|调试二分|二分调试|git bisect|branch coverage|code coverage|test coverage|revision bisection/i,
    why:['两条分支都测过，正好到门槛的输入会不会仍有问题？','Can both branches be covered while the value right on the boundary is wrong?'],
    controls:[ctl('limit','至少多少','At least',1,100,10,1,'',true),ctl('bug','从哪版改错','First faulty revision',1,8,5,1,'',true),
      pick('edge','测试集','Tests',[['两侧','Either side'],['含边界','Include cutoff']])],
    ...testFilm.clock,compare:['edge',0,1],
    fields:[['cover','分支覆盖率','Branch coverage','%'],['fails','失败数','Failures'],['first','定位到版本','Identified revision']],
    data:(p,t)=>{const a=testFilm.at(p,t).now;return [50*new Set(a.results.map(x=>x.result)).size,a.results.filter(x=>!x.pass).length,a.identified?a.bad!:'—']},
    hint:['加入正好等于门槛的输入，再沿 0 到 8 号版本二分。','Include equality. Then bisect revisions zero through eight.'],
    assume:['手算一处条件的两条分支。9 个线性版本里只引入一次错误，结果可重复。','One decision and two branches. Nine linear revisions with one persistent fault. Deterministic test results.'],
    source:'Google Testing Blog, Code Coverage Best Practices (2020). Git bisect documentation.',
  }),
  gitgraph:lab({
    inline:['head','main','index','work'],
    title:['Git 分支与提交图','Git branches and commit graph'],
    cue:/Git\s*(?:分支|提交图|合并|变基|回退|提交历史)|\bGit (?:branches|branching|commit graph|merge|rebase|reset|history)|git.{0,4}commit 图|合并和变基|merge (?:and|vs) rebase/i,
    why:['最后两个文件都一样，提交图也会一样吗？','If the resulting files match, will the commit histories match too?'],
    controls:[pick('action','纸上操作','Diagram action',[['merge','merge'],['rebase','rebase'],['soft','soft'],['mixed','mixed'],['hard','hard']])],
    ...graphFilm.clock,compare:['action',0,1],
    fields:[['head','主题分支','Topic'],['main','主分支','Main'],['index','暂存区','Index'],['work','工作区','Worktree']],
    data:(p,t)=>{const a=graphFilm.at(p,t).now;return [a.head,a.main,a.index,a.work]},
    hint:['切换 merge 与 rebase。再看 3 种 reset 哪些位置跟着变。','Compare merge and rebase, then inspect the three reset modes.'],
    assume:['固定两文件、无冲突，当前分支为 topic，reset 目标均为 B。字母只作编号，灰色表示从两个分支都走不到。不操作真实仓库。','Two tracked files. No conflicts. Topic is checked out. Resets target B. Gray means unreachable from either branch. No repository operations.'],
    source:'Pro Git 3.6, Rebasing and 7.7, Reset Demystified.',
  }),
}

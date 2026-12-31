import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 先按两版错误率结算整个观察窗，再决定下一窗的流量。门槛以百分点计。
export function release(p:Params,t:number){
  const step=Math.floor(t),ci=p.tests===1,fractions=p.plan===1?[100,100,100]:[p.first!,Math.max(25,p.first!),100]
  let total=0,requests=0,extra=0,failed=false
  const rows=fractions.map((scheduled,i)=>{
    const live=ci&&step>=i+2,share=live&&!failed?scheduled:0,n=share*p.requests!/100
    const gain=share*(p.candidate!-p.baseline!)/100
    const mixed=p.baseline!+gain,affected=n*(p.candidate!-p.baseline!)/100
    const diff=p.plan===2?gain:p.candidate!-p.baseline!
    const rollback=share>0&&diff>p.gate!+Number.EPSILON*100
    if(live){
      requests+=n;total+=p.requests!*mixed/100;extra+=affected
      if(rollback)failed=true
    }
    return {live,share,n,mixed,affected,diff,rollback}
  })
  const latest=rows.filter(r=>r.live).at(-1)
  return {rows,latest,requests,extra,total,failed,step,ci}
}
export const delivery:Collection={
  canary:lab({
    cue:/CI\s*[/／-]\s*CD|持续集成|持续交付|持续部署|灰度(?:发布|上线)|金丝雀发布|发布回滚|canary (?:release|deploy|rollout)|continuous (?:integration|delivery|deployment)/i,
    title:['CI/CD、灰度发布与回滚','CI/CD and canary releases'],
    why:['测试全过，新版错误率却高了 2 个百分点。只盯全站错误率，第一轮能看出来吗？','Tests pass, but the new error rate rises by two percentage points. Will a sitewide check catch it?'],
    controls:[pick('plan','发布策略','Rollout',[['分批看新版','Canary rate'],['一次全放','All at once'],['分批看全站','Global rate']]),
      pick('tests','构建后测试','Tests',[['失败','Fail'],['通过','Pass']],1),
      domain(ctl('requests','每窗请求','Requests per window',100,50000,10000,100,'',true),1,1e10),
      domain(ctl('first','首批比例','First share',1,25,5,1,'%'),0,100),
      ...['baseline','candidate'].map((k,i)=>domain(ctl(k,i?'新版错误率':'旧版错误率',i?'New error':'Old error',0,5,i?2.2:.2,.1,'%'),0,100)),
      domain(ctl('gate','增幅上限','Allowed increase',0,2,.6,.1,'pp'),0,100)],
    duration:5,compare:['plan',1,0],
    fields:[['extra','预计多错请求','Expected extra errors','',5],['seen','新版累计流量','New requests','',4],['errors','预计全部错误','All expected errors','',5],
      ['global','最近一窗全站错误率','Last sitewide error','%',6],['rollback','触发回滚','Rollback triggered']],
    inline:['extra','global'],
    data:(p,t,zh)=>{
      const a=release(p,t)
      return [a.extra,a.requests,a.total,a.latest?.mixed??'—',a.failed?zh?'是':'Yes':zh?'否':'No']
    },
    marks:()=>[stop('start','构建','Build',0),stop('ci','测试','Tests',1),stop('one','第 1 窗','Window 1',2),stop('two','第 2 窗','Window 2',3),stop('three','第 3 窗','Window 3',4),stop('end','决定下一步','Decision',5)],
    frame:(_,t,zh)=>(zh?['构建','测试','第 1 窗','第 2 窗','第 3 窗','决定']:['Build','Test','Window 1','Window 2','Window 3','Decision'])[Math.floor(t)]!,
    hint:['同一组错误率，先看新版再看全站。比较首批、回滚时刻和已经多错的请求。','Keep rates fixed. Compare canary and global checks, rollback time and errors already incurred.'],
    note:(p,t,zh)=>{
      const a=release(p,t),row=a.latest
      if(t<1)return zh?'从同一次构建开始，测试通过才分流。':'Start with one build. Send traffic only after tests pass.'
      if(!a.ci)return zh?'测试失败，没把新版本交给用户。':'The tests failed. No deployment took place.'
      if(!row)return zh?'离线测试过了。接下来要量真实流量里的错误。':'The test gate passed. Live errors are a separate check.'
      if(a.failed&&!row.rollback)return zh?'新版流量已归 0。前面多出的错误仍在总数里。':'New traffic is back to zero. Earlier excess errors remain.'
      if(!row.share)return zh?'这窗没给新版流量，没有新版样本。':'No canary traffic and no canary sample.'
      return (zh?'增幅 ':'Increase ')+digits(row.diff,6)+' pp '+(row.rollback?' > ':' ≤ ')+p.gate+' pp'+(row.rollback?(zh?'，下一窗回滚。':'. Roll back next window.'):(zh?'，允许下一窗继续。':'. Continue next window.'))
    },
    assume:['示例策略。每窗请求等量，给定错误率固定，按期望计，增量严格大于上限时下一窗撤回。首批后至少 25%，再到 100%。不含采样噪声、告警延迟或数据迁移。','Equal windows and fixed expected rates. Roll back next window if increase exceeds limit. Second share at least 25%, then 100%. No noise, delay or migrations.'],
    caption:['pp 是百分点。灰色给旧版，蓝色给新版。允许出现小数期望或负增量。','pp means percentage points. Gray for old, blue for new. Fractional expectations and negative deltas are possible.'],
    math:[tex`e=(1-f)e_0+fe_1`,tex`\Delta N=nf(e_1-e_0)`],
    source:'Google SRE Workbook · Canarying Releases',
  }),
}

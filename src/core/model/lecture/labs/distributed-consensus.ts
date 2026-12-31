import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,type Page} from './step-film.js'

type Round=Page & {logs:string[];commit:number;term:number;leader:string;votes:number;event:Text;online:boolean}
export function elect(p:Params){
  // P committed everywhere. X from term 1 is either local or replicated to a majority.
  const log=['PX',p.saved?'PX':'P','P']
  let commit=p.saved?2:1,term=1,leader='A',votes=0
  const out:Round[]=[]
  const step=(event:Text,line:Text,mark?:Page['mark'],online=false)=>{
    out.push({logs:log.slice(),commit,term,leader,votes,event,line,online,...(mark?{mark}:{})})
  }
  step(['任期 1','Term 1'],p.saved?['X 在 A 和 B，任期 1 的主节点 A 已提交它。','X is on A and B. Leader A committed it in term one.']:
    ['X 只有 A 存了，还没提交。P 已经在 3 台上提交。','Only A has X. X is uncommitted. P was committed on all three.'],undefined,true)
  leader='—'
  step(['A 被隔开','A isolated'],['只看相连的 B 和 C。A 单独拿不到多数。','Look at B and C. A cannot reach a majority alone.'])
  function vote(id:number,first:boolean){
    term++
    const peer=3-id
    // All existing entries have term one. Last index breaks a tie on last term.
    votes=1+Number(log[id]!.length>=log[peer]!.length)
    const name='ABC'[id]!
    if(votes===2)leader=name
    step([name+' 参选',name+' runs'],votes===1?['B 留着更长的同任期日志，拒绝给 C 投票。','B has a longer log at the same last term. It refuses to vote for C.']:
      ['候选者的日志至少一样新，加上自己一票，有 2 票。','The candidate is at least as up to date. With its own vote it has two.'],
      first?['vote','第一次投票','First vote']:['retry','下一任期','Next term'])
  }
  vote(p.tryC?2:1,true)
  if(votes<2)vote(1,false)
  const index=leader==='B'?1:2
  log[index]+='Y'
  step(['主节点追加 Y','Append Y'],['新主写下本任期的 Y，先等另一台确认。','The leader appends Y in its own term and waits for a peer.'])
  log[3-index]=log[index]!
  commit=log[index]!.length
  step(['多数确认','Majority'],['B、C 已经有相同前缀和本任期的 Y，主节点可以提交。','B and C have the prefix and Y of the current term. The leader can commit.'],['majority','复制到多数','Replicate'])
  log[0]=log[index]!
  step(['A 重新连上','A rejoins'],p.saved?
    ['A 补上 Y。已提交的 P 和 X 一直留着。','A adds Y. Both committed entries P and X stay.']:
    ['A 发现第 2 格任期冲突，未提交的 X 被 Y 替换。已提交的 P 仍在。','A replaces conflicting uncommitted X at index two with Y. Committed P stays.'],completion('重新连上','Rejoin'),true)
  return out
}
export const raftFilm=film(elect)
export function overlap(p:Params){
  const f=p.faults!,n=3*f+p.extra!,q=p.rule===0?Math.floor(n/2)+1:p.rule===1?n-f:n
  const both=Math.max(0,2*q-n),honest=Math.max(0,both-f)
  return {n,f,q,both,honest,live:q<=n-f}
}
export const votesFilm=film(p=>{
  const a=overlap(p)
  function row(i:number,line:Text,mark?:Page['mark']){return {line,i,...(mark?{mark}:{})}}
  return [
    row(0,['同一轮里，正常节点只支持 1 个值。故障节点可能支持两边，也可能沉默。','In one round, correct replicas vote once. Faulty replicas can sign both or remain silent.']),
    row(1,['把第 1 组同意票尽量向左排。','Place the first quorum as far left as possible.']),
    row(2,['第 2 组尽量向右排，中间重合的就是最少共同票数。','Pack the second quorum to the right. This minimizes overlap.'],['both','重叠','Overlap']),
    row(3,a.honest?['即使故障都挤进交集，仍有正常节点会拒绝第二份冲突票。','Even here a correct voter in the overlap must refuse a conflicting vote.']:
      ['共同的票可能全来自会说两套话的节点，两份相反结果都可能凑够票。','All shared voters could equivocate. Both conflicting sets could gather enough votes.'],['safe','排除双投','Remove equivocation']),
    row(4,!a.live?['故障节点都不回复，剩余票数达不到门槛。','If faulty nodes stay silent, the remaining votes fall short.']:
      a.honest?['即使故障节点都沉默，正常节点的票数也够，交集还保住了正常票。','Enough correct votes remain even with silence. A correct intersection is guaranteed.']:
      ['沉默时票数够，但仍然排除不了双投。','Silence leaves enough votes. Conflicting votes are still possible.'],completion('故障沉默','Silent faults')),
  ]
})
export const consensus:Collection={
  raft:lab({
    inline:['committed','votes','leader','term'],
    title:['Raft 选主与日志复制','Raft elections and log replication'],
    cue:/\bRaft\b|Raft选主|分布式选主|raft consensus|共识.{0,3}日志复制/i,
    why:['原来的主节点断联，另外两台会把它写过的记录全丢掉吗？','If the leader is cut off, which old entries survive the next election?'],
    controls:[pick('saved','旧主写 X','X at term 1',[['只有 A','A only'],['A、B 已提交','A+B committed']],1),
      pick('tryC','先参选','First to run',[['B','B'],['C','C']],1)],
    ...raftFilm.clock,compare:['saved',0,1],
    fields:[['committed','已提交前缀长度','Committed length'],['votes','当前得票','Votes'],['leader','相连侧主节点','Connected leader'],['term','相连侧任期','Term']],
    data:(p,t)=>{const a=raftFilm.at(p,t).now;return [a.commit,a.votes,a.leader,a.term]},
    hint:['把 X 改成只写到 A，比较 C 得票和 A 重连后第 2 格的内容。','Keep X only on A. Compare the vote count for C and slot two after A returns.'],
    assume:['固定 3 节点，无恶意故障。旧日志末项任期相同，按长度比新旧。展示相连侧视角，省去超时与回退探测。','Three fixed nodes, crash faults only. Old entries share a term, so index breaks ties. Connected-side view. Timeouts and next-index probing omitted.'],
    source:'Ongaro & Ousterhout, In Search of an Understandable Consensus Algorithm, 5.2–5.4 (2014).',
  }),
  bft:lab({
    inline:['certain','shared','q','available'],
    title:['拜占庭容错与 3f+1','Byzantine fault tolerance and 3f+1'],
    cue:/拜占庭(?:法定人数|将军|容错|故障|共识|问题)|\bp?BFT\b|Byzantine (?:fault|consensus|generals)|3\s*f\s*\+\s*1.{0,6}(?:副本|节点)/i,
    why:['两组票都过半，共同那几票会不会全来自说了两套话的节点？','Can two majorities share only voters who endorsed both sides?'],
    controls:[domain(ctl('faults','最多故障 f','Fault bound f',1,8,1,1,'',true),1,1000000,'positive fault count for this two-quorum diagram'),
      pick('extra','节点数','Replica count',[['3f','3f'],['3f + 1','3f + 1']]),
      pick('rule','门槛 q','Threshold q',[['过半','Majority'],['n − f','n − f'],['全体','All']])],
    ...votesFilm.clock,compare:['extra',0,1],
    fields:[['certain','交集内保证正常的票','Guaranteed correct overlap'],['shared','最少共同票','Least overlap'],['q','门槛','Quorum'],['available','故障全沉默时最多票数','Without faults voting']],
    data:(p,t)=>{const a=overlap(p);return [t>=3?a.honest:'—',t>=2?a.both:'—',a.q,a.n-a.f]},
    hint:['切换 3f 和 3f + 1。再试全票同意，若有人不回还能继续吗？','Switch between 3f and 3f + 1. Try unanimity. Can you proceed if one stays silent?'],
    assume:['同一轮、固定成员、一人一票可辨来源。只验两个法定人数的必要条件，默认其余消息最终可达，未演完整共识协议。','Fixed authenticated members in one round. Quorum conditions only. Other messages eventually arrive. This is not a complete consensus protocol.'],
    math:[tex`2q-n>f,\quad q\le n-f\implies n>3f`],
    source:'Stanford CS244b, PBFT background, Quorums and Byzantine faults (2022).',
  }),
}

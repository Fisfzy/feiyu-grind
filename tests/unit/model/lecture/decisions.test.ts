/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {cells,trustRows} from '../../../../src/core/model/lecture/labs/decisions.js'
import {game,payoffs,searchA} from '../../../../src/core/model/lecture/labs/decisions-search.js'
import {setup,topics} from './lab-examples.js'
it('边界防护与经典 AI 标题',()=>topics({
  guardcells:['数组越界','越界写','bounds checking'],trustboundary:['同源策略','XSS','CSRF','SQL 注入','same-origin policy'],
  astar:['A*','A* 搜索','A-star search','启发式搜索'],minimax:['Minimax','α-β 剪枝','博弈树','alpha beta pruning'],
},['A*B 矩阵','字符串 A*','minimax regret','书架上的格子']))
it('第 4 格合法，第 5 格越界。开启检查时在首次越界前停下',()=>{
  expect(cells(setup('guardcells')).at(-1)).toMatchObject({inside:4,cross:1,stopped:false})
  for(const check of [0,1])for(let size=1;size<=6;size++)for(let writes=1;writes<=8;writes++){
    const a=cells({check,size,writes}).at(-1)!
    expect(a.inside).toBe(Math.min(size,writes))
    expect(a.inside+a.cross).toBe(check?Math.min(size,writes):writes)
    expect(a.stopped).toBe(!!check&&writes>size)
  }
})
it('同源是协议主机端口三元组，独立于三个输入防护示意',()=>{
  const p=setup('trustboundary')
  expect(trustRows(p).at(-1)!.result[0]).toContain('登录态')
  for(let origin=0;origin<4;origin++)for(let kind=0;kind<4;kind++)for(const safe of [0,1]){
    const a=trustRows({origin,kind,safe})
    expect(a[0]!.result[0]).toBe('待判定')
    expect(a.at(-1)!.accepted).toBe(kind?!!safe:origin===0)
  }
})
it('A* 高估反例。未高估时穷举小图对照两条路径，含等长和零边',()=>{
  const p=setup('astar')
  expect(searchA(p).at(-1)!.winner!.g).toBe(7)
  expect(searchA({...p,ha:2}).at(-1)!.winner!.g).toBe(4)
  for(const sa of [0,1,2])for(const sb of [0,2])for(const ag of [0,1,3])for(const bg of [0,2,4]){
    for(const ha of [0,ag])for(const hb of [0,bg]){
      const a=searchA({sa,sb,ag,bg,ha,hb})
      expect(a.at(-1)!.winner!.g).toBe(Math.min(sa+ag,sb+bg))
      expect(a[2]!.winner).toBeNull()
    }
  }
})
it('剪枝只改读过的叶子数。所有 64 种正负分布和同分情况，与完整搜索比较',()=>{
  const p=setup('minimax')
  expect(game(p).at(-1)).toMatchObject({alpha:4,skip:[4,5],best:0})
  expect(game({...p,reverse:1}).at(-1)!.skip).toHaveLength(0)
  for(let m=0;m<64;m++)for(const reverse of [0,1]){
    const q:Record<string,number>={...p,reverse}
    for(let j=0;j<6;j++)q['leaf'+j]=m&(1<<j)?-1:1
    const a=game(q).at(-1)!,b=game({...q,prune:0}).at(-1)!,n=payoffs(q)
    expect(a.alpha).toBe(Math.max(Math.min(...n.slice(0,3)),Math.min(...n.slice(3))))
    expect(a.best).toBe(b.best)
    expect(new Set([...a.seen,...a.skip]).size).toBe(6)
  }
})

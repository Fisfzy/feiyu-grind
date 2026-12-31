/** 先判实际接线，再选最短的说理。所有中间量和题图来自同一个解。 */
import type { Circuit, Part } from './plan.js'
import { copyCircuit, meter, num, resistive, units } from './plan.js'
import type { Solved } from './solve.js'
import { measured, solveDC } from './solve.js'

export interface Reason {
  title:string
  text:string
  tex?:string
  parts:string[]
  /** 两组端点按导线连通性上色、加形状；不能把电位恰好相同的两个节点画成接通。 */
  pins?:string[]
  lifted?:{circuit:Circuit;result:Solved}|undefined
}
const t=String.raw
const abs=(n:number)=>num(Math.abs(n))
const unit=(x:string)=>t`\,\mathrm{${x}}`
const v=unit('V'),a=unit('A')
// 只忽略浮点运算的尾差。真正截到 6 位有效数字时仍写约等号。
const eq=(x:number)=>Math.abs(Number(num(x))-x)<=Math.abs(x)*64*Number.EPSILON?'=':'\\approx '
export function reading(d:Circuit,s:Solved,zh:boolean):Reason[]{
  const pick=(cn:string,en:string)=>zh?cn:en
  const rows:Reason[]=[]
  const source=s.source
  const load=d.parts.filter(resistive),id=d.find?.id
  const target=d.parts.find(p=>p.id===id)
  const at=(p:Part)=>s.part[p.id]!
  const same=(x:number,y:number)=>Math.abs(x-y)<=1e-9*Math.max(1e-12,Math.abs(x),Math.abs(y))
  const g=(q:string)=>s.group[q]!
  const name=(q:string)=>d.nodes?.find(n=>n.at===q)?.name
  const describe=(q:string)=>name(q)??q
  const group=(p:Part)=>[g(p.a),g(p.b)].sort().join('/')
  const near=(p:Part,node:string)=>g(p.a)===node||g(p.b)===node
  const open=d.parts.find(p=>p.kind==='switch'&&!p.closed)
  const lit=load.filter(p=>at(p).amps!==0)
  const positive=g(source.a),negative=g(source.b)
  const track=target&&resistive(target)?target:undefined
  // 只有两条分压臂、桥上一个跨接元件时才说“桥”。先算空载的两个分压，再在有电流时计入负载。
  const arm=(node:string,rail:string)=>load.find(q=>near(q,node)&&near(q,rail))
  const across=d.parts.find(p=>{
    const x=g(p.a),y=g(p.b)
    return (resistive(p)||p.kind==='voltmeter')&&x!==y&&![x,y].some(n=>n===positive||n===negative)&&
      arm(x,positive)&&arm(x,negative)&&arm(y,positive)&&arm(y,negative)&&load.length===(resistive(p)?5:4)
  })
  if(across){
    const unloaded=copyCircuit(d)
    unloaded.parts=unloaded.parts.filter(p=>p.id!==across.id)
    delete unloaded.find
    delete unloaded.hide
    const result=solveDC(unloaded)
    const lifted=result.ok?{circuit:unloaded,result}:undefined
    const legs=[across.a,across.b].map(q=>{
      const u=arm(g(q),positive)!,l=arm(g(q),negative)!
      const high=u.value!,low=l.value!,unloaded=source.value!*low/(high+low)
      rows.push({title:pick(`先看 ${describe(q)} 侧分压`,`Divider at ${describe(q)}`),
        text:pick(`先假想取下 ${across.id}。从电源负端量，${describe(q)} 的电位等于 ${l.id} 上的电压。`,
          `Temporarily lift ${across.id}. Relative to the negative terminal, the node voltage equals the drop on ${l.id}.`),
        tex:t`U_{${describe(q)}0}=${num(source.value!)}\times\frac{${num(low)}}{${num(high)}+${num(low)}}${eq(unloaded)}${num(unloaded)}${v}`,
        parts:[u.id,l.id],pins:[q],lifted})
      return {unloaded,resistance:high*low/(high+low)}
    })
    const [left,right]=legs as [typeof legs[number],typeof legs[number]]
    const balanced=same(left.unloaded,right.unloaded)
    if(!balanced&&resistive(across)){
      const rs=left.resistance+right.resistance
      rows.push({title:pick('两侧的等效内阻','Equivalent resistance'),lifted,
        text:pick('把电源看作短路来求等效内阻。两边各自上下臂并联，得到的两个电阻再串联。',
          'To get the equivalent resistance, short the ideal source in the calculation. Parallel the two arms on each side, then add.'),
        parts:load.filter(p=>p!==across).map(p=>p.id),tex:t`R_{\rm th}${eq(rs)}${num(rs)}\,\Omega`})
    }
    rows.push({title:balanced?pick('等电位，支路无电流','Equal potential, no cross current'):pick('中点电位不同','Unequal potentials'),
      text:balanced?pick(`${across.id} 两端等电位，左右两边仍有电流。`,`Both ends of ${across.id} have the same potential. Both dividers still draw current.`)
        :pick(`接回 ${across.id} 后再看两端的实际电位。`,`With ${across.id} connected, check the actual node potentials.`),
      tex:!balanced&&resistive(across)?
        t`I_{${across.id}}=\frac{${num(left.unloaded)}-${num(right.unloaded)}}{${num(left.resistance+right.resistance)}+${num(across.value!)}}${eq(at(across).amps)}${num(at(across).amps)}${a}`:
        t`U_{${across.id}}${eq(at(across).volts)}${num(at(across).volts)}${v}`,
      parts:[across.id],pins:[across.a,across.b]})
  }else{
    if(open){
      const restored=copyCircuit(d)
      restored.parts.find(p=>p.id===open.id)!.closed=true
      const prior=solveDC(restored)
      const dark=prior.ok?load.filter(p=>at(p).amps===0&&prior.part[p.id]!.amps!==0):[]
      rows.push({title:pick(`${open.id} 断开`,`${open.id} is open`),
        text:dark.length?pick(`${dark.map(p=>p.id).join('、')} 这条路不通了。先沿还能走通的线看。`,
          `No current passes through ${dark.map(p=>p.id).join(', ')}. Trace the remaining path.`):
          pick('电流不能跨过开关两端的空隙。','Current cannot cross the open contacts.'),
        parts:[open.id,...dark.map(p=>p.id)],tex:t`I_{${open.id}}=0${a}`})
    }
    const parallel=lit.map(p=>lit.filter(q=>group(q)===group(p))).filter(ps=>ps.length>1)
      .sort((x,y)=>Number(y.includes(target!))-Number(x.includes(target!)))[0]??[]
    const twins=parallel.length===2?parallel:undefined
    const pair=parallel[0]
    const rp=pair?1/parallel.reduce((s,p)=>s+1/p.value!,0):0
    if(pair){
      const labels=parallel.map(p=>p.id).join(zh?'、':', ')
      rows.push({title:pick('沿线找两端','Follow both ends'),parts:parallel.map(p=>p.id),pins:[pair.a,pair.b],
        text:pick(`${labels} 的两端分别连在同一对节点上，电压相同。`,`${labels} span the same two nodes, so they share a voltage.`),
        tex:twins?t`R_\parallel=\frac{${num(twins[0]!.value!)}\times ${num(twins[1]!.value!)}}{${num(twins[0]!.value!)}+${num(twins[1]!.value!)}}${eq(rp)}${num(rp)}\,\Omega`:
          t`R_\parallel=(\textstyle\sum_i 1/R_i)^{-1}${eq(rp)}${num(rp)}\,\Omega`})
    }
    const rest=lit.filter(p=>!parallel.includes(p))
    const simple=s.total>0&&rest.every(p=>same(Math.abs(at(p).amps),s.total))
      &&same(source.value!/s.total,rp+rest.reduce((sum,p)=>sum+p.value!,0))
    if(simple){
      const vals=rest.map(p=>num(p.value!));if(rp)vals.push(num(rp))
      const sum=vals.length<=4?vals.join('+'):num(source.value!/s.total)
      rows.push({title:pick('看干路','Source current'),parts:[source.id,...rest.map(p=>p.id)],
        text:vals.length===1?pick('电源两端只剩这一组负载。','Only this load remains across the source.'):
          pick('沿主回路把串联的电阻加起来，再用电源电压除。','Add series resistances along the path, then divide the supply voltage by the total.'),
        tex:t`I=\frac{${num(source.value!)}}{${sum}}${eq(s.total)}${num(s.total)}${a}`})
    }
    if(pair&&simple&&rest.length){
      const drop=Math.abs(at(pair).volts)
      rows.push({title:pick('分支两端的电压','Voltage across the branches'),parts:parallel.map(p=>p.id),pins:[pair.a,pair.b],
        text:pick('电源电压还有一部分落在串联电阻上。','Some supply voltage is dropped across the series resistance.'),
        tex:t`U_\parallel=${num(s.total)}\times ${num(rp)}${eq(drop)}${num(drop)}${v}`})
    }
    if(open&&simple&&!pair&&track&&lit.includes(track)&&rest.length>1){
      const other=rest.filter(p=>p!==track)
      const ohms=other.reduce((z,p)=>z+p.value!,0)
      const u=Math.abs(at(track).volts)
      rows.push({title:pick(`留给 ${track.id} 的电压`,`Voltage left for ${track.id}`),parts:[track.id],pins:[track.a,track.b],
        text:pick(`从电源电压里减去 ${other.map(q=>q.id).join('、')} 上的压降。`,
          `Subtract the drop across ${other.map(q=>q.id).join(', ')} from the supply voltage.`),
        tex:t`U_{${track.id}}=${num(source.value!)}-${num(s.total)}\times ${num(ohms)}${eq(u)}${num(u)}${v}`})
    }
    if(!s.total)rows.push({title:pick('没有闭合通路','No closed path'),parts:[source.id],
      text:pick('理想电压表也不通电流。电流为 0 时，两点间仍可能有电压。','An ideal voltmeter carries no current. A voltage can exist without a current.'),tex:t`I=0${a}`})
  }
  if(target&&d.find){
    const value=measured(d,s)!,kind=d.find.quantity,r=at(target)
    const sym={current:'I',voltage:'U',power:'P'}[kind]
    const law=target.kind==='voltmeter'&&kind==='voltage'?t`${num(s.volts[target.a]!)}-${num(s.volts[target.b]!)}`:
      resistive(target)?(kind==='current'?t`\frac{${abs(r.volts)}}{${num(target.value!)}}`:kind==='voltage'?t`${abs(r.amps)}\times ${num(target.value!)}`:t`${abs(r.volts)}\times ${abs(r.amps)}`):''
    let text=meter(target)?target.kind==='ammeter'?pick('电流表串进这条线上，从标 + 的接线柱流入为正。','The ammeter is in series. Current entering + is positive.'):
      pick('用电压表正端的电位减去负端的电位。','Subtract the potential at − from that at +.'):
      pick('只用这个元件两端的电压和流过它的电流。','Use the voltage and current of this component alone.')
    if(open&&track&&kind==='current'){
      const other=copyCircuit(d);other.parts.find(p=>p.id===open.id)!.closed=true
      const s0=solveDC(other)
      if(s0.ok&&s.total<s0.total&&value>Math.abs(s0.part[target.id]!.amps)){
        text=pick(`总电流从 ${num(s0.total)} 降到 ${num(s.total)} A，${target.id} 两端电压却从 ${abs(s0.part[target.id]!.volts)} 升到 ${abs(r.volts)} V，所以这条支路的电流反而变大。`,
          `Total current falls from ${num(s0.total)} to ${num(s.total)} A, but the voltage across ${target.id} rises from ${abs(s0.part[target.id]!.volts)} to ${abs(r.volts)} V. This branch draws more current.`)
      }
    }
    rows.push({title:pick(`回到 ${target.id}`,`Read ${target.id}`),parts:[target.id],text,
      tex:t`${sym}_{${target.id}}${law?'='+law:''}${eq(value)}${num(value)}${unit(units[kind])}`})
  }
  if(!rows.length)rows.push({title:pick('看电源两端','At the supply'),parts:[source.id],
    text:pick('把各支路流入和流出的电流相加，每个节点的净流入都为 0。','At every node current entering equals current leaving.'),
    tex:t`I${eq(s.total)}${num(s.total)}${a}`})
  return rows
}

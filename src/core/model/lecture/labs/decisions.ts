import {gameTree} from './decisions-search.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

// Abstract paper cells. No machine addresses, byte representation or program execution.
export function cells(p:Params){
  const n=p.size!,attempts=p.writes!,stop=p.check?Math.min(n+1,attempts):attempts
  return ints(stop+1).map((i):Page&{i:number;inside:number;stopped:boolean;cross:number}=>{
    const stopped=!!p.check&&i>n,cross=stopped?0:Math.max(0,i-n)
    return {i,inside:Math.min(i,n),stopped,cross,
      line:!i?['框内是一排可用格子，右边的格子代表相邻的别处。','Only the boxed row belongs to this array. The cells to its right stand for unrelated data.']:
        stopped?['下标已经等于长度。先核对范围，这次写入被拦住。','The index equals the length. The range check stops this write.']:
        cross?['纸上继续向右写，会碰到框外。真实程序越界的结果没有保证。','On paper the write lands outside the box. Actual unchecked out-of-range behavior is not predictable.']:
        i===n?['最后一格的编号比长度小 1。','The final valid index is one less than the length.']:
        ['下标在范围内，只改框内的 1 格。','A valid index changes one cell inside the box.'],
      ...(i===stop?{mark:completion('停笔','Stop')}:i===n?{mark:['last','最后可写','Last valid']}:{}),
    }
  })
}
export const cellFilm=film(cells)
type Gate=Page&{i:number;action:Text;result:Text;accepted:boolean}
type Gates=[Text,Text,Text,Text,Text,Text]
export function trustRows(p:Params){
  const data:Gates[]=[
    [['页面 A','Page A'],['读另一页','Read another page'],['二者同源','Same origin'],['跨源，禁止读','Cross-origin, denied'],
      ['路径变化不改变源，可以读。','Another path keeps the origin. A read is allowed.'],
      ['协议、主机和端口要全相同。禁止读取回应，不等于禁止发出一切请求。','Scheme, host and port must all match. Blocking reads does not block every request.']],
    [['留言','Comment'],['显示内容','Render content'],['按文字显示','Display as text'],['混入页面结构','Treated as markup'],
      ['这里的留言只进文本节点。即使外形像排版标记也照原样显示。','A text node displays even markup-shaped text literally.'],
      ['把外来文字送进标记解析器，就给了它改变页面结构的机会。','A markup parser can treat outside text as page structure.']],
    [['已登录','Signed in'],['更改偏好','Change setting'],['缺凭证，拒绝','Missing proof · denied'],['仅凭登录态放行','Cookie alone accepted'],
      ['服务器要求额外的防伪凭证。这个跨站请求没带，拒绝写入。','The server requires an anti-CSRF token. This cross-site request has none. No write.'],
      ['自动带上的登录态能说明账号，不能说明用户有意作出这次更改。','An automatically attached cookie identifies the account but does not establish intent.']],
    [['搜索词','Search term'],['交给数据库','Send to DB'],['绑定为 1 个值','Bound as a value'],['拼进语句','Mixed into syntax'],
      ['语句的结构先固定，参数只占一个值的位置。','The statement structure is fixed. A bound parameter occupies one value slot.'],
      ['拼接会让输入进入语句解析阶段。前端筛过也没有隔开两种角色。','Concatenation lets input enter the statement parser. A browser check does not separate data from syntax.']],
  ]
  const kind=p.kind!,r=data[kind]!,on=kind===0?p.origin===0:!!p.safe
  const out=on?r[2]:r[3]
  function step(i:number,line:Text,mark?:Page['mark']):Gate{
    return {i,action:i===0?r[0]:r[1],result:i<2?['待判定','Pending']:out,accepted:on,line,...(mark?{mark}:{})}
  }
  return [
    step(0,kind===0?['先比较两个页面的源。','Compare the two origins.']:['只看输入的角色，不运行任何内容。','Trace the role of the input. No content executes.']),
    step(1,kind===2?['本例假设浏览器随请求附带会话，缺少额外的防伪凭证。','Assume cookies accompany this request, with no anti-CSRF token.']:
      kind===0?['本题没有跨源读取许可。','This example has no cross-origin read permission.']:
      ['看输入进入的是数据位置，还是结构解析的位置。','Look at whether input enters a data slot or a syntax parser.'],['check','到边界','At boundary']),
    step(2,on?r[4]:r[5],completion('结果','Outcome')),
  ]
}
export const gateFilm=film(trustRows)
export const models:Collection={
  ...gameTree,
  guardcells:lab({
    inline:['inside','cross','blocked'],
    title:['栈上数组与越界写','Stack array bounds and out-of-bounds writes'],
    cue:/栈上数组|栈上越界|数组越界|下标越界|越界写|数组边界|缓冲区越界|array bounds|out[- ]of[- ]bounds writ|bounds checking/i,
    why:['能装 4 个值的数组，下标 4 还在里面吗？没提示就一定没越界吗？','Does index four fit a four-element array? Does silence guarantee a valid write?'],
    controls:[ctl('size','可用格数','Capacity',1,6,4,1,'',true),ctl('writes','计划写几格','Planned cells',1,8,5,1,'',true),
      pick('check','写前检查','Check first',[['纸上继续','Paper trace'],['拦住越界','Stop at bound']])],
    ...cellFilm.clock,compare:['check',0,1],
    fields:[['cross','纸上越界格数','Outside cells'],['inside','有效写入','Inside'],['blocked','拦下','Stopped']],
    data:(p,t)=>{const a=cellFilm.at(p,t).now;return [a.cross,a.inside,Number(a.stopped)]},
    hint:['点格子选最后想写到哪一格，然后打开边界检查。','Tap the last intended cell and enable bounds checking.'],
    assume:['纸上模型，8 格中最多 6 格属数组。框外只表示别处，不预测真实栈布局或故障结果。','Eight paper slots with up to six in the array. Outside cells are symbolic. No machine layout or failure behavior is predicted.'],
    math:[tex`0\le i<n`],source:'C++ Core Guidelines, Bounds safety profile.',
  }),
  trustboundary:lab({
    title:['同源策略、XSS、CSRF 与 SQL 注入防护','Same-origin policy, XSS, CSRF and SQL injection prevention'],
    cue:/同源策略|跨站脚本|跨站请求伪造|SQL\s*注入|\b(?:XSS|CSRF)\b|same.origin policy|cross.site scripting|SQL injection/i,
    why:['浏览器认得登录的人，也就知道这次更改是本人想要的吗？','Does a browser session establish that a user intended a change?'],
    controls:[pick('kind','情形','Case',[['同源','Origin'],['XSS','XSS'],['CSRF','CSRF'],['SQL 注入','SQL']],2),
      pick('safe','处理','Handling',[['直接接收','Unseparated'],['分开核对','Separate and check']]),
      pick('origin','变化处','URL change',[['路径','Path'],['协议','Scheme'],['主机','Host'],['端口','Port']],3)],
    ...gateFilm.clock,compare:p=>p.kind?{...p,safe:1-p.safe!}:{...p,origin:p.origin?0:3},primary:'kind',
    fields:[['result','处理结果','Outcome'],['operation','当前动作','Action']],
    data:(p,t,zh)=>{const a=gateFilm.at(p,t).now;return [a.result[zh?0:1],a.action[zh?0:1]]},
    hint:['点同源，只改网址的一部分。换到留言、偏好或查找场景，比较输入交给谁处理。','Change one URL component. Switch to a comment, preference, or lookup to compare handling.'],
    assume:['纯示意页。跨源读未获授权。CSRF 例假定附带登录态。文字只在普通 HTML 正文显示，SQL 只绑定值。','Inert diagram. No cross-origin read grant. CSRF assumes cookies are sent. Text in an ordinary HTML body. SQL value binding only.'],
    source:'MDN Same-origin policy. OWASP Cheat Sheet Series, XSS, CSRF and SQL Injection Prevention.',inline:['result','operation'],
  }),
}

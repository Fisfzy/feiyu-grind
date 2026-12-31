import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

// Forward known-answer fixtures. Public zero test inputs, no application data.
// Unit tests compare every displayed byte with the platform implementation.
const prefixes=['66e94bd4','58e2fcce','0388dace','f795aaab']
export function vectorBlocks(p:Params){
  return ints(p.blocks!).map(i=>({i,context:p.counter?i:null,prefix:prefixes[p.counter?i:0]!}))
}
export const modeFilm=film(p=>ints(p.blocks!+1).map((i):Page&{i:number}=>({
  i,line:i===0?['每格是 16 字节全零测试块。只显示输出前 4 字节。','Each test block is sixteen zero bytes. The display shows the first four output bytes.']:
    p.counter?['CTR 对本格计数器做分组运算，再与输入异或。本例输入全是 0。','CTR applies the block primitive to the counter, then XORs with the input. Here each input byte is zero.']:
    ['ECB 把每个完整块各自交给同一分组运算，本格不读位置参数。','ECB applies the same block operation independently to each full input block without a position input.'],
  ...(i===p.blocks?{mark:completion('核对输出','Outputs')}:i===1?{mark:['first','第 1 块','First block']}:{}),
})))
// Tiny forward arithmetic only. Fixed parameters for a classroom illustration, no supplied keys.
function power(x:number,e:number,n:number){
  let y=1
  for(let j=0;j<e;j++)y=y*x%n
  return y
}
export function arithmetic(p:Params){
  const a=power(5,p.a!,23),b=power(5,p.b!,23),sent=power(p.message!,3,55)
  return {a,b,alice:power(b,p.a!,23),bob:power(a,p.b!,23),sent,returned:power(sent,27,55)}
}
export const keysFilm=film(p=>{
  const lines:Text[]=p.rsa?[
    ['接收方公开 (55,3)，自己留着 27。这里仅演示 RSA 的整数运算。','The recipient publishes (55,3) and holds 27. We show RSA integer arithmetic only.'],
    ['发送方拿到公开参数，选择 0 到 54 的消息整数。','The sender takes the public parameters and a message integer from zero through fifty-four.'],
    ['把整数的 3 次方除以 55，只传余数。','Send the cube of the message modulo fifty-five.'],
    ['接收方做 27 次幂并取余，本例回到原数。','Raising to the twenty-seventh power modulo fifty-five returns the original integer.'],
  ]:[
    ['公开底数 5 和模数 23。两边各留一个数。','Both use base five and modulus twenty-three. Each keeps one exponent.'],
    ['分别算出两个公开份额，指数不随份额传递。','Compute the two public shares locally. Exponents stay at their source.'],
    ['只把各自算出的份额交给对方。','Exchange only the two public shares.'],
    ['各自把对方的份额做本地的幂。指数相乘次序互换，余数相同。','Each raises the received share to its own exponent. The exponent products agree.'],
  ]
  return lines.map((line,i):Page&{i:number}=>({line,i,...(i===3?{mark:completion('本地结果','Result')}:i===2?{mark:['wire','传送','On the wire']}:i===1?{mark:['prepare','准备','Prepare']}:{} )}))
})
// Exact prefix of SHA-256(UTF-8(salt || message)) for six public strings.
// Signature pane is a truth table for a valid signature of the original message.
const samples=[['16477688','ec7d56a0'],['5473f5a2','0e009046'],['6873212e','acf72047']]
export function verification(p:Params){
  const salt=['','S1','S2'][p.salt!]!,message=p.changed?'Blue':'blue'
  return {message,salt,original:samples[p.salt!]![0]!,received:samples[p.salt!]![p.changed!]!,
    verifies:!p.changed,matched:!p.changed}
}
export const digestFilm=film(p=>{
  const a=verification(p)
  const phases:Text[]=[
    ['固定消息 blue。上半部核对摘要，下面单独核对原文签名。','Fix the message blue. Check a digest above and a separate signature of the original message below.'],
    ['把盐前缀和原文一起算 SHA-256。换盐，核对时也得用同一个盐。','Compute SHA-256 of the salt prefix and message. Use that same prefix to check.'],
    ['接收方手里已有待查的文字，对它重新算一次。','The recipient already has candidate text. Compute its digest again.'],
    a.matched?['重算结果相同。比较时已经有候选文字，过程没有从摘要取回原文。','Digests match. We started with a candidate. No text was recovered from the digest.']:
      ['首字母大小写变了，重算的完整摘要就不同。','Changing case changes the full digest.'],
    a.verifies?['用签名人的可信公钥检查消息和签名，本例通过。盐只用于上面的摘要例子。','The message and signature verify with the trusted public key. Only the digest example uses salt.']:
      ['原签名签的是 blue，换成 Blue 后原签名不能通过核验。','The signature covers blue. It does not verify for Blue.'],
  ]
  return phases.map((line,i):Page&{i:number}=>({i,line,...(i===4?{mark:completion('验签','Verify')}:i===3?{mark:['compare','比摘要','Match']}:i===1?{mark:['digest','算摘要','Hash']}:{} )}))
})
export const primitives:Collection={
  blockmode:lab({
    title:['分组密码模式 · ECB 与 CTR','Block cipher modes · ECB and CTR'],
    cue:/分组密码模式|分组加密模式|分组模式|电子密码本|计数器模式|block cipher modes?|\bECB\b|\bCTR (?:mode|encryption)/i,
    why:['3 块输入都是 16 字节的 0。哪种运算还要知道自己在第几格？','With three equal input blocks, which mode also needs a counter?'],
    controls:[pick('counter','模式','Mode',[['ECB','ECB'],['CTR','CTR']]),ctl('blocks','测试块数','Test blocks',1,4,3,1,'',true)],
    ...modeFilm.clock,compare:['counter',0,1],
    fields:[['block','处理块数','Processed'],['hex','输出开头','Output prefix'],['count','本格计数器','Counter']],
    data:(p,t)=>{const i=modeFilm.at(p,t).now.i,a=vectorBlocks(p)[i-1];return [i,a?.prefix??'—',a?.context??'—']},
    hint:['对同一组公开测试块切换两种模式，沿连线核对每格用了哪些输入。','With the same public test blocks, follow each wire to see the inputs to each mode.'],
    assume:['AES-128 全零测试向量，不填充。CTR 从 0 计起。这里只核对正向运算，真实应用请用库的认证加密并遵守 nonce 规则。','Public all-zero AES-128 test fixture, no padding. CTR starts at zero. Forward operation only. For real use follow library AEAD and nonce requirements.'],
    source:'NIST SP 800-38A 6.1, 6.5 and SP 800-38D. Public test fixture checked with node:crypto.',
    inline:['hex','count','block'],
  }),
  keymath:lab({
    title:['RSA 与 Diffie–Hellman','RSA and Diffie–Hellman'],
    cue:/\bRSA\b|Diffie[- –]?Hellman|DH 密钥交换|迪菲.?赫尔曼|密钥协商|密钥交换|public key encryption/i,
    why:['两人没见过。要让两边算出同一个数，路上必须传这个数吗？','Must two people send the shared value itself to agree on it?'],
    controls:[pick('rsa','运算','Operation',[['Diffie–Hellman','Diffie–Hellman'],['RSA','RSA']]),
      ctl('a','DH 左指数','DH left exponent',1,21,6,1,'',true),ctl('b','DH 右指数','DH right exponent',1,21,15,1,'',true),
      ctl('message','RSA 消息整数','RSA message',0,54,42,1,'',true)],
    ...keysFilm.clock,compare:['rsa',0,1],
    fields:[['wire','传递的整数','Sent'],['left','左侧结果','Left result'],['right','右侧结果','Right result'],['ready','待发送','Prepared']],
    data:(p,t)=>{const a=arithmetic(p);return [t>=2?p.rsa?a.sent:a.a+' ↔ '+a.b:'—',p.rsa?p.message!:t>=3?a.alice:'—',t>=3?p.rsa?a.returned:a.bob:'—',
      t>=1?p.rsa?a.sent:a.a+' · '+a.b:'—']},
    hint:['DH 改任意一边指数，比较结果。RSA 改原数，看左发右收。','Change one DH exponent. Then change an RSA message and trace its one-way journey.'],
    assume:['固定小整数手算，仅说明数学运算。未包含身份认证、密钥派生或 RSA 编码，不能保护真实信息。','Tiny integer arithmetic only. No authentication, key derivation or RSA encoding. Unsuitable for protecting data.'],
    source:'RFC 2631 2.1.1 and RFC 8017 5.1. Classroom numbers only.',inline:['wire','left','right','ready'],
  }),
  digest:lab({
    inline:['test','verified','input'],
    title:['哈希、加盐与数字签名','Hashing, salt and digital signatures'],
    cue:/数字签名|密码哈希|加盐哈希|哈希(?:与|、|和)?加盐|散列摘要|消息摘要|哈希(?!表|环|一致性|分片|索引|碰撞)|哈希函数|数字验签|\bhashing\b|digital signatures?|salted hash|message digest|hash functions?|hashing, salt/i,
    why:['核对时拿到 1 个摘要，原来的文字从哪里来？','When checking a digest, where does the original text come from?'],
    controls:[pick('changed','收到的文字','Received',[['blue','blue'],['Blue','Blue']],1),
      pick('salt','盐前缀','Salt prefix',[['无','None'],['S1','S1'],['S2','S2']],1)],
    ...digestFilm.clock,compare:['changed',0,1],
    fields:[['test','摘要比较','Digest match'],['verified','原文签名','Signature'],['input','收到的文字','Received']],
    data:(p,t,zh)=>{const a=verification(p);return [t<3?'—':a.matched?'=':'≠',t<4?'—':a.verifies?zh?'通过':'Valid':zh?'未通过':'Invalid',a.message]},
    hint:['点首字母改大小写，换盐，比较重新计算和用公钥验签各需要什么。','Change case and salt. Compare the inputs for a digest check and a public-key verification.'],
    assume:['上面展示 6 个固定 SHA-256 样例的前 4 字节。下方是 Ed25519 验签的两种已核实结果。短盐仅示意，不能用作口令存储方案。','Four-byte prefixes from six SHA-256 fixtures. Two checked Ed25519 verification outcomes. Short salt is illustrative only, not a password storage scheme.'],
    source:'NIST SP 800-63B-4 3.1.1.2, FIPS 180-4, RFC 8032 5.1.7.',
    math:[tex`h=\mathrm{SHA256}(s\parallel m)`],
  }),
}

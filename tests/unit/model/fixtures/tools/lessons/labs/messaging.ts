import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  redelivery:{lecture:[
    ['队列里只有编号 17 这 1 条消息。先加 5 分，写入成功，但队列没收到确认。','There is one event, number seventeen. Five points were saved but its acknowledgement went missing.','lost','balance'],
    ['超时重投，按每次都加的规则，积分到了 10。','The timeout triggers redelivery. Applying every arrival brings the score to ten.','end','balance'],
    ['换成按编号去重。把 17 和加分一起提交。重投时已经有记录，只确认，积分保持 5。这就是幂等（idempotency）。','Record the event ID with the points. Redelivery now only acknowledges the existing entry. The score stays five. This is idempotency.','end','balance',{once:1}],
  ]},
  shuffle:{lecture:[
    ['A 有 8 条，B、C、D 各 2 条。分给 2 台，A 和 C 在左，B 和 D 在右。','Eight A records and two each for B, C and D. Shuffle to two workers. A and C go left, B and D right.','sent','peak'],
    ['同时开始，右边做 4 条，左边做 10 条，等左边就得花 10 个单位。','Working in parallel, the right handles four but the left handles ten. This round costs ten units.','end','time'],
    ['改成 4 台，A 仍由同一台做。总用时从 10 降到 8，没有减半。','With four workers, A still runs on one machine. Time falls from ten to eight, far from half.','end','time',{workers:4}],
    ['把 A 拆开，最慢的要 4 个单位。4 份部分和最后还得再合，4 加 4 仍是 8。','Split A. The busiest worker now costs four. Combining the four partial sums costs four more, still eight total.','end','time',{split:1}],
  ]},
  blockmode:{lecture:[
    ['3 个公开测试块，每块都是 16 字节的 0。ECB 逐块算，右栏只抄结果开头的 4 个字节。','Use three public test blocks of sixteen zero bytes each. ECB applies the block operation separately. Read just the first four bytes on the right.','end','hex'],
    ['换到 CTR，沿每行看中间那一格，计数器依次取 0、1、2。只有输入块还不够，还要带上这格计数。','For CTR, follow the middle column. Each position uses a counter, zero, one and two. The data block alone does not specify the operation.','end','count',{counter:1}],
  ]},
  keymath:{lecture:[
    ['用一组可以手算的小整数。左边留 6，右边留 15，分别取 5 的幂再对 23 取余，得到 8 和 19。','Use tiny classroom integers. Each side raises five to its exponent, six or fifteen, modulo twenty-three. The results are eight and nineteen.','prepare','ready'],
    ['左边把 8 传过去，右边送回 19。','The left sends eight and the right sends nineteen.','wire','wire'],
    ['左边用 19 的 6 次方，右边用 8 的 15 次方。两边对 23 取余都得到 2。这个 2 没有在路上传。','Use nineteen to the sixth and eight to the fifteenth. Both give two modulo twenty-three. The two never crossed the wire.','end','right'],
    ['RSA 的整数例子换了任务。左边把 42 变成 3 传给右边，右边用自己的运算取回 42。','The RSA integer example has a different task. The left sends three for the message forty-two. The recipient recovers forty-two.','end','right',{rsa:1}],
  ]},
  digest:{lecture:[
    ['原文是 blue，前面加上同一份盐 S1。右边收到的是大写 B 开头的 Blue。','The original was blue, prefixed by the salt S1. The candidate begins with a capital B.','digest','input'],
    ['接收方先拿到文字再重算。开头分别是 5473 和 0e00，这两份摘要不同。','Recompute from the supplied candidate. The prefixes start with 5473 and 0e00. The digests differ.','compare','test'],
    ['下方单独用可信公钥验原文签名，改了大小写也过不了。','Below, check the original signature with the trusted public key. The case change fails verification.','end','verified'],
    ['把 B 改回小写。重算相同，原签名也能通过。两种核对都从候选文字出发。','Restore lowercase b. The digest matches and the signature verifies. Both checks start with a candidate message.','end','verified',{changed:0}],
  ]},
}

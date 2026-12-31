import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  capture:{lecture:[
    ['看最右边的 y。它不归括号里的 λy 管，是自由变量（free variable）。','The rightmost y is outside the inner lambda. It is a free variable.',0,'free'],
    ['要把它代进 x 的位置，先把内部绑定的 y 一起换名为 z。','Before substituting for x, rename the inner binder and its occurrence to z.','rename','term'],
    ['代入后得到一个函数，接收 z，返回 y 作用到 z。右边带进来的 y 仍是自由的。','The new function takes z and applies y to z. The incoming y remains free.','beta','free'],
    ['给这个函数 w，结果是 y w。','Apply it to w and the result is y w.','end','term'],
    ['试一次故意照抄。外来的 y 被内层捕获，同样给 w 却得到 w w。','Try literal replacement. The incoming y is captured, and the same test gives w w.','end','caught',{safe:0}],
  ]},
  variance:{lecture:[
    ['实参是 Cat 数组。给参数的元素类型起名 T，匹配后 T 就是 Cat，取第 1 项也得到 Cat。','The argument is an array of Cat. Matching its element type T gives Cat, so reading the first element gives Cat.','infer','type'],
    ['把它当 Animal 数组读，每次拿到 Cat 都符合承诺。','Reading it as Animal works because every Cat is an Animal.','read','read'],
    ['问题在写。这个接口允许写 Dog，Cat 数组却装不下。Java 会在这次写入时拒绝。','The interface accepts Dog but a Cat array cannot store one. Java rejects this write at runtime.',4,'write'],
    ['即使这次选 Cat 写进去没事，允许写 Dog 的接口仍然不安全。','Changing the example to Cat succeeds, but the interface that permits Dog is still unsafe.','end','safe',{dog:0}],
    ['改成只读，写约束就去掉了。这个方向的替换成立。','Make the view read-only. Removing the write requirement makes this substitution safe.','end','safe',{mode:0}],
  ]},
  parsing:{lecture:[
    ['把 x 加 3 乘 4 切成 5 个 token。这里 x 取 2。','Split x plus three times four into five tokens. Use x equal to two.','lex','count'],
    ['乘法优先，3 和 4 先组成一棵子树，加号在树根。','Multiplication binds more tightly. Three and four form a subtree. Addition is the root.','tree','root'],
    ['按树生成第一条中间指令。先把 3 乘 4 的结果 12 存到 t1。','The first intermediate instruction saves three times four as t1, worth twelve.','inner','inner'],
    ['再加 x，结果是 14。','Add x to get fourteen.','end','value'],
    ['给 x 加 3 套上括号，树根就变成乘号了。第一步得到 5，最后是 20。','Group x plus three. Multiplication becomes the root. The first result is five and the final result is twenty.','end','value',{parens:1}],
  ]},
  optimize:{lecture:[
    ['程序只交出 r。输入 a 取 2、b 取 3，常数 2 乘 3 可以直接折成 6。','Only r is observable. With a equal to two and b equal to three, fold the constant product two times three to six.','fold','n'],
    ['从 r 往上找，它要用 u 和 v。k 已被常数替代，d 也没再被读。','Trace r back to u and v. The value of k was propagated, and d has no use.','live','n'],
    ['删去这两行，还是 8 乘 7 得 56。','Remove both lines. Eight times seven still gives fifty-six.','prune','out'],
    ['现在只有 1 个寄存器。算 v 时 u 还要用，只好先把 u 暂存到内存。','With one register, computing v displaces the still-needed u. Spill u to memory.','peak','save'],
    ['最终乘法再读回 u。换成 2 个寄存器，两次额外搬运都可以省下。','The final product reads u back. Two registers avoid both extra moves.','end','load',{slots:2}],
  ]},
  garbage:{lecture:[
    ['撤掉所有根引用。A 没有入边，但 B 和 C 互相指着，C 还指着 D。','Remove every root. A has no incoming reference, B and C refer to each other, and C points to D.',0,'counts'],
    ['只按引用计数，A 释放后 B、C、D 入边各有 1 条，都留了下来。','With reference counting alone A is freed. B, C and D each still have one incoming link.','end','remain'],
    ['用标记清除（mark and sweep）从根出发，没有任何对象能到达。','Tracing from the roots with mark and sweep reaches nothing.','marked','marked',{rc:0}],
    ['4 个对象都能清掉。再把一个根接到 B，看看 D 这回能不能被访问。','All four are reclaimed. Add a root at B and check whether D becomes reachable.','end','removed'],
    ['从 B 到 C 再到 D，这次 3 个都要留着。','Reach C from B and then D. All three must stay this time.','end','remain',{roots:2}],
  ]},
}

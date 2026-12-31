import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  tape:{
    setup:['图灵机（Turing machine）先读 111。从左到右读到空白，回到个位开始加 1。','Start with 111. The Turing machine scans to the blank and returns to the units bit to add one.'],
    ask:['只数内容变了的格子。加完 1 有几格变了？','How many cells change their contents when we add one?'],
    lecture:[
      ['末尾 3 个 1 都变成 0，还有进位。左边空白格写入 1，得到 1000。共改了 4 格。','The three trailing ones become zeros. The carry writes one into the left blank. Four cells changed to make 1000.','end','writes'],
      ['把输入换成 110。右移找空白的规则照旧。','Change the input to 110. The same scan finds the blank.','edge','head',{value:6}],
      ['个位原来是 0，只改这 1 格就得到 111。纸带能延伸，步骤多不代表做不到。','The last zero turns into one. A single changed cell gives 111. An extensible tape can trade more steps for simpler operations.','end','writes'],
    ]},
  diagonal:{lecture:[
    ['假设有个判定器 H。给它任何程序和输入，它都能停下来，准确预言该程序停不停。','Assume H always terminates and correctly predicts halting for every program and input.',0,'expr'],
    ['用 H 构造 D。把传来的程序和它自己的描述交给 H，然后故意反着做。','Construct D. Ask H about the supplied program on its own description, then do the opposite.','build','expr'],
    ['现在把 D 自己的描述交给 D。假设 H 预言这次会停。','Feed D its own description. Suppose H predicts halting.','self','expect'],
    ['D 按规则就要一直转，预言错了。','By its rule D loops forever. That contradicts the prediction.','end','actual'],
    ['如果 H 改口说不停呢？D 就停。两种回答都矛盾，所以这样的通用判定器不存在。','If H predicts a loop instead, D halts. Both answers contradict the assumed universal decider.','end','actual',{prediction:0}],
  ]},
  reduction:{lecture:[
    ['5 个点排成链，选 0、2、4 凑成 3 个互不相邻的点。其余只有 1 和 3。','On this five-vertex path, pick nonadjacent vertices 0, 2, 4. The complement is 1 and 3.',0,'chosen'],
    ['每条边至少碰到 1 或 3。问能否选 3 个独立点，等价于问能否用 2 个点覆盖所有边。','Every edge touches 1 or 3. An independent set of at least three is equivalent to a vertex cover of at most two.','end','result'],
    ['把 4 换成 3。上面 2 和 3 相邻，下面的补集恰好漏掉 2 到 3 这条边。','Replace 4 with 3. Above, 2 and 3 are adjacent. Below, their edge is exactly the one missed.','end','bad',{chosen:13}],
    ['这次只否掉这份候选。NP 讲的是肯定答案有办法快速核验，P 和 NP 是否相等仍是开放问题。','This rejects one certificate. NP means yes instances have efficiently verifiable witnesses. Whether P equals NP remains open.','end','result'],
  ]},
  higher:{lecture:[
    ['输入 1、2、3、4。map 把每个数翻倍，filter 留下至少是 5 的 6 和 8。','Map doubles 1, 2, 3, 4. Filter keeps 6 and 8, both at least five.','filtered','mapped'],
    ['reduce 从 0 开始加，得到 14。每项只读自己的输入，先算哪一个都不影响结果。','Reduce sums from zero to get fourteen. Independent calls give the same results in any evaluation order.','end','sum'],
    ['现在每个结果再加上之前读过的输入之和 c。从左算，输出 2、5、9、14，留下的数加起来是 28。','Now add the sum c of earlier inputs to each doubled value. Left first gives 2, 5, 9, 14. The retained sum is 28.','end','sum',{stateful:1}],
    ['先算右边，仍放回原位。结果变成 11、11、10、8，和是 40。共享状态让计算顺序影响答案。','Evaluate from the right and restore the original slots. We get 11, 11, 10, 8, totaling 40. Shared state made order matter.','end','sum',{reverse:1}],
  ]},
  dispatch:{lecture:[
    ['r 声明为 Base，实际指向 Sub。参数 x 声明为 Shape，编译时先定下 handle(Shape) 这个重载。','Base variable r refers to a Sub. Argument x is declared Shape, selecting handle(Shape) at compile time.','compile','signature'],
    ['运行时按接收对象找实现。Sub 重写了这个版本，调用 Sub.handle(Shape)。','Dynamic dispatch starts at the receiver. Sub overrides this method, so Sub.handle(Shape) runs.','end','owner'],
    ['把 x 的声明换成 Circle，两边的对象都没变。现在选中 Circle 版，Sub 没重写它，所以执行 Base 的实现。','Declare x as Circle without changing either object. The selected Circle overload has no override here, so Base supplies the body.','end','owner',{arg:1}],
  ]},
}

import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  adapt:{p:{mode:0},lecture:[
    ['把 A B C B D 当成 5 个 token。用前一个预测后一个，预训练例子一共计入 4 个位置。','Use A B C B D as five tokens. Predict the next token from its neighbor. All four targets count here.','start','weights'],
    ['换成只计回答的微调。后 2 个目标是 B 和 D。输入 A 的梯度整列都是 0。','Train only on the answer targets B and D. The entire gradient column for input A is zero.','grad','loss',{mode:1}],
    ['单独调每个权重，更新后 A 接 D 仍是 25%。','Separate weights leave the probability of D after A at 25%.','end','prob'],
    ['换成秩 1 的 LoRA。输入 A 和 B 这次共用改动，练 B 接 D 时，A 接 D 也升到约 47.54%。','Rank-one LoRA ties A and B in this example. Training B → D raises the A → D probability to about 47.54% too.','end','prob',{mode:2}],
    ['换到工具循环。问 7 包、每包 8 件。第一次请求没有拿到值。','Switch to tools. For seven packs of eight the first call returns no value.','reply','calls',{mode:3}],
    ['重试拿到 56 才能据此回答。把次数上限降到 1，看看 agent 该停在哪儿。','Retrying returns 56. Try a budget of one and see where the agent should stop.','end','answer'],
  ]},
  fitts:{lecture:[
    ['从起点到目标中心是 120 px，目标宽 16 px。要跨过 7.5 个目标宽度。','A distance of 120 px over 16 px is 7.5 target widths.','aim','ratio'],
    ['难度约 3.09 bit。用这里的示例系数，预计需要 389 ms。','Difficulty is about 3.09 bits. The sample coefficients predict 389 ms.','end','estimate'],
    ['距离加倍，宽度增到 80 px。现在只跨 3 个目标宽度，预计用时降到 280 ms。点「自己试」，先按起点再点目标。','Double the distance and widen the target to 80 px. Three target widths predict 280 ms. Try pressing start and then the strip.','end','estimate',{distance:240,width:80}],
  ]},
  encoding:{p:{form:0},lecture:[
    ['从 0 起画，80 和 100 的柱长比是 1 比 1.25。','From zero, 80 and 100 have a length ratio of 1 to 1.25.','end','data'],
    ['把起点抬到 72。纸上剩 8 和 28，右边的柱子看起来成了左边的 3.5 倍。','Cut the axis at 72. The visible amounts are 8 and 28, a length ratio of 3.5.','end','seen',{form:1}],
    ['用半径表示数值，面积就变成 1.5625 倍。','Mapping the numbers to radii gives an area ratio of 1.5625.','end','seen',{form:3}],
    ['把半径改成按平方根算，圆面积比才回到 1.25。','Use square-root radii to restore an area ratio of 1.25.','end','seen',{form:2}],
  ]},
  modules:{
    setup:['起初，存储把 price 改名。读入层原样传出，每条箭头的使用方都用到这个字段。','First, storage renames price and the reader passes fields through unchanged. Every arrow leads to a user of that field.'],
    ask:['连存储一起算，有几处要核对？','Including storage, how many modules need inspection?'],
    lecture:[
      ['从存储沿箭头查到列表和报表，6 处都用到了原来的字段名。','Follow the arrows to the list and report. All six modules rely on the old name.','end','affected'],
      ['现在让读入层把新字段转回原来的接口。模块还是 6 个，只剩存储和读入这 2 处要查。','Let the reader translate back to the old interface. There are still six modules, but only storage and the reader need inspection.','end','affected',{wrap:1}],
      ['要是读入层自己又改了输出，查询和导出还是会受影响。','Changing the reader’s own output still reaches search and export.','end','affected',{start:1}],
    ],
  },
  reachability:{p:{all:0},lecture:[
    ['先让 A 查券、领券。B 再查就拿不到，这条顺序没出错。','Let A check and claim first. B cannot claim. This one schedule is fine.','end','status'],
    ['把每一步的选择都摊开。中间的 (1, 1) 表示两个人都查到还有券。','Try both choices at each step. At (1, 1) both have seen a coupon available.','twice','reached',{all:1}],
    ['先查的结果没有失效，A、B 就能先后领走同一张券。沿实线走 4 步就到 (2, 2)。','Trusting the stale checks lets both claim. Follow the solid path for four actions to (2, 2).','end','bad'],
    ['复查和领取合成一步。查完所有可达状态，(2, 2) 仍到不了。这个结论只限于眼前的规则。','Recheck and claim together. Exhausting the reachable states leaves (2, 2) unreachable under these rules.','end','status',{recheck:1}],
  ]},
}

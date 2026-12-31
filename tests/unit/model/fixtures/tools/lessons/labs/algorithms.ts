import type { Example } from './cases.js'
export const examples:Record<string,Example>={
  bisect:{
    setup:['下标从 0 开始。先在 1、2、2、2、4、6、9 里找第 1 个不小于 2 的数。','Using zero-based indices, first find the first value at least 2 in 1, 2, 2, 2, 4, 6, 9.'],
    ask:['二分查找（binary search）停在哪个下标？','Mark where binary search will stop.'],
    lecture:[
      ['下标 3 已经是 2。左边还有可能，右边界要移到 3。继续找，最后落在 1。','Index 3 holds 2, but there may be an earlier match. Move the upper bound to 3. We finish at 1.','end','left'],
      ['改成找第 1 个大于 2 的数。遇到相等还得往右走，停在下标 4。','Now ask for the first value greater than 2. Move right on equality. This time we stop at 4.','end','left',{right:1}],
      ['把开头两项换成 5、1，再找左边界。二分返回 2，直接从左看，第 0 项就符合。','Change the first two values to 5 and 1. Bisection returns 2 for the lower bound. Scanning from the left gives 0.','end','left',{right:0,v1:5,v2:1}],
    ],
  },
  partition:{lecture:[
    ['给快速排序（quicksort）一排从 1 到 8 的数。每次用末项分，8 的左边留下 7 个，右边没有。','Run quicksort on 1 through 8, always taking the last key. The first split leaves 7 keys on the left and none on the right.','first','pivot'],
    ['又得比 6 次、5 次，一直到 1 次。一共 28 次。','Next come 6 comparisons, then 5, all the way to 1. The total is 28.','end','count'],
    ['归并排序（mergesort）把同一排对半分，合并时一边用完就停。这次只比了 12 次。','Mergesort halves the same input. Each merge stops comparing when one side empties. That takes 12 comparisons here.','end','count',{method:0}],
    ['让快排用中间靠左的数，第一次就能分成 3 个和 4 个。','Choose the lower middle as pivot. Quicksort now starts with groups of 3 and 4.','first','pivot',{method:2}],
  ]},
  stairs:{lecture:[
    ['一次能走 1 或 2 级。动态规划（DP）先填第 0 格。什么都不走，算 1 种。','Take 1 or 2 stairs per jump. Dynamic programming starts with one way to stay at zero.','zero','ways'],
    ['最后走 1 级得从 1 来，走 2 级得从 0 来。第 2 格填 2。','A final jump of 1 comes from step 1. A jump of 2 comes from 0. Put 2 in cell 2.','split','ways'],
    ['算到第 6 级时，第 4 格在不同分支出现了 2 次。表里填 1 次，就能两处用。','When solving step 6, step 4 appears twice in the recursion tree. Fill it once, then use it twice.','prior','fills'],
    ['从第 5 级来的 8 种，加上第 4 级来的 5 种，一共 13 种。','There are 8 ways from step 5 and 5 from step 4. That makes 13.','end','ways'],
  ]},
  greedy:{lecture:[
    ['用 1、3、4 凑 6。按贪心算法（greedy algorithm），先拿 4。','Make 6 with 1, 3 and 4. A greedy algorithm takes 4 first.','first','left'],
    ['剩下 2 只能用两个 1，合计 3 枚。','Only two ones fit the remaining 2. That makes 3 coins.','greedy','greedy'],
    ['如果第一枚拿 3 呢？再拿一个 3，2 枚就够了。单枚最多 4，所以没法只用 1 枚。','Start with a 3 instead. Another 3 finishes in 2 coins. One coin cannot pay 6 because the largest is 4.','end','best'],
    ['把 3 换成 2。同样凑 6，先拿 4 这回就能做到最少。','Replace 3 with 2. For the same 6, taking 4 first is now optimal.','end','best',{b:2}],
  ]},
  queens:{lecture:[
    ['4 个皇后不能同列，也不能共用斜线。第 1 行先试最左边。','Four queens cannot share a column or diagonal. Start at the left of row 1.','first','placed'],
    ['第 2 行放到第 3 列后，第 3 行全被封住了。','With the second queen in column 3, every square of row 3 is attacked.','blocked','placed'],
    ['回溯（backtracking）只撤回第 2 行这枚，第 1 行先留着。','Backtracking removes only the second queen. Leave the first one for now.','undo','backs'],
    ['把这个起点下的分支试完，才换第 1 行。按行看，最后是第 2、4、1、3 列。','Only after exhausting that start do we change row 1. The first solution uses columns 2, 4, 1 and 3.','end','backs'],
  ]},
}

import type { Example } from './cases.js'
export const examples:Record<string,Example>={
  bst:{
    setup:['先把 1 到 7 按从小到大插入空的二叉搜索树（BST）。','First insert keys 1 through 7, in order, into an empty binary search tree.'],
    ask:['从根开始找 7，点出要比较几次。','Mark the number of key comparisons to find 7 from the root.'],
    lecture:[
      ['每个新数都比前面的大，一路往右接。找 7 要从 1 一直比到 7。','Each new key is larger, so it joins on the right. Finding 7 visits every key.','end','checks'],
      ['还是这 7 个数。先插 4，再插 2、6、1、3、5、7。','Same keys. Insert 4 first, then 2, 6, 1, 3, 5, 7.','built','height',{order:0}],
      ['这次只经过 4、6、7。能省几次比较，得看树长成了什么样。','This time we visit 4, 6 and 7. The savings depend on the shape of the tree.','end','checks'],
      ['再删根 4。它两边都有孩子，先找右子树里最小的 5。','To delete root 4 with two children, find the smallest key on its right, 5.','successor','size',{key:4,mode:2}],
      ['让 5 接上来。按左、根、右读，剩下的键仍从小到大。','Put 5 in its place. Inorder still reads from smallest to largest.','end','sorted'],
    ],
  },
  heap:{lecture:[
    ['看这个最小堆（min-heap）。7 在 4 前面，它们是兄弟，谁大都行。','In this min-heap, 7 precedes 4. Siblings can appear in either order.',0,'order'],
    ['在末尾放入 1，它比父节点 4 小。','Insert 1 at the end. It is smaller than its parent 4.','append','order'],
    ['先跟 4 换，再跟 2 换，1 浮到了顶。','Swap with 4, then 2. The new key 1 swims to the top.','top','swaps'],
    ['取走 1。用最后的 4 填空，先别急着再取。','Remove 1. Fill the gap with the last key, 4. Wait before removing again.','fill','removed'],
    ['两个孩子里 2 比 7 小。让 4 跟 2 换，下一次就能取 2。','Of the two children, 2 is smaller than 7. Swap 4 with 2. Now 2 is next.','end','top'],
  ]},
  probing:{lecture:[
    ['把 3、11、19、5 放进 8 格哈希表（hash table）。起点都按除以 8 的余数算。','Place 3, 11, 19 and 5 in eight slots. Each probe starts at the remainder modulo 8.',0,'size'],
    ['再放 7 会超过一半。把表长加倍，原来的键也得重新取模。','Adding 7 would exceed half capacity. Double the table and rehash the existing keys.','grow','size'],
    ['找 19。它和 3 除以 16 的余数都是 3，所以还要查第 4 格。','Look up 19. Both 19 and 3 leave remainder 3 modulo 16. Check slot 4 next.','end','probes'],
    ['把上限改成 75%，这次没扩容。第 4 格已经被 11 占了，还得多查 1 格。','At a 75% limit the table stays at eight. Slot 4 already holds 11, so we need one more probe.','end','path',{limit:1}],
  ]},
  lifo:{
    setup:['按 1 到 5 的顺序把同样的 5 项放进栈（stack）和队列（queue）。','Insert items 1 to 5 in that order into both a stack and a queue.'],
    ask:['先从栈里取 1 个。点它原来的编号。','Which item comes out of the stack first? Mark its input ID.'],
    lecture:[
      ['栈从刚放进去的一端取，先出 5。队列从另一端取，先出 1。','The stack pops the latest arrival, 5. The queue takes the earliest one, 1.','first','stack'],
      ['再看看把它们都取完的顺序。','Now follow both until they are empty.','end','queue'],
      ['改成只放 2 个就取 1 个。3 还没进来，栈里先出来的就变成 2。','Remove one after just two arrivals. Item 3 has not arrived, so 2 pops first.','first','stack',{after:2}],
    ],
  },
  growing:{lecture:[
    ['先给动态数组（dynamic array）留 4 格。写第 4 项时还有空位。','Reserve four slots for a dynamic array. Item 4 still fits.','full','writes'],
    ['第 5 项放不下了。另开 8 格，先搬旧的 4 项。','Item 5 no longer fits. Allocate eight slots and copy the first four.','copy','copied'],
    ['再写入 5。这次追加写了 5 格。','Now store item 5. That append cost five writes.',7,'writes'],
    ['放到第 9 项，一共搬了 4 加 8，也就是 12 项。','Through item 9 we copied 4 plus 8, or 12 items.','end','copied'],
    ['如果每次只多开 1 格，得搬 4、5、6、7、8 项，一共 30 项。','Growing by one copies 4, 5, 6, 7 and 8 items, totaling 30.','end','copied',{growth:1}],
  ]},
  disjoint:{lecture:[
    ['在并查集（union–find）里，从 7 沿箭头走到 6、4、0。方框 0 是根。','In union–find, follow the arrows from 7 to 6, 4 and 0. The square at 0 is the root.','root','before'],
    ['把这条路上的点直接接到 0。再从 7 找根只走 1 条边，下面的组员一个都没换。','Point this path straight to 0. Finding the root from 7 takes one hop now. No member changed sets.','end','distance'],
    ['少做最后一次合并。7 所在的组就只剩 4 到 7，改分组的是合并这一步。','Omit the last union. Only 4 through 7 share the set. The union decides membership.','end','members',{joins:6}],
  ]},
}

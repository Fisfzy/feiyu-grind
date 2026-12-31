import type { Example } from './cases.js'
export const examples:Record<string, Example>={
  dijkstra:{lecture:[
    ['S 到 A 只要 2，到 B 要 5。定点版 Dijkstra 会先认定 A 的距离是 2。','S to A costs 2 and S to B costs 5. Dijkstra settles A at 2.','second','settled'],
    ['可 B 到 A 是负 4。从 S 经过 B 到 A 只要 1，这个算法已经不再改 A。','But B to A costs −4. The route through B reaches A for 1. The settled label will not change.','cross','tentative'],
    ['蓝线走 A 到 T，一共 4。逐条查路径，经过 B 再去 A，合计是 3。负边让这次定点失效。','The blue route to T costs 4. Checking every route gives 3 via B then A. The negative edge breaks the guarantee.','end','best'],
    ['把负 4 换成 1。所有边都非负，这次算法和核对都得到 4。','Replace −4 by 1. Every edge is nonnegative now. Both methods give 4.','end','best',{ba:1}],
  ]},
  spanning:{lecture:[
    ['先用 Prim 修路。从 S 出发，接 A 要 4，接 B 要 7，先接 A。','Start Prim at S. Linking A costs 4 and B costs 7. Choose A.','first','edges'],
    ['再用 3 接 B，用 2 接 T。要连通 4 个点，最少一共花 9。','Connect B for 3 and T for 2. The cheapest connected network costs 9.','tree','cost'],
    ['但从 S 单独去 T，走 S、A、T 只要 8。树上得绕 B，多花 1。','For a single trip from S to T, S–A–T costs 8. The tree detours via B and costs one more.','end','best'],
    ['改用 Kruskal，先看全图最便宜的边 B 到 T。','Kruskal starts instead with the cheapest edge anywhere, B to T.','first','edges',{method:1}],
    ['虽然选边的顺序不同，最后的总价还是 9。','Different order, same final total of 9.','end','cost'],
  ]},
  growthrate:{lecture:[
    ['假定每个操作一样贵。10 项时，100n 是 1000 次，n 的平方只有 100 次。','Assume equal cost per operation. At 10 items, 100n costs 1000 operations while n squared costs only 100.','ten','linear'],
    ['把规模拖到 100，两边都是 10000 次。','Move to 100 items. Both counts reach 10000.','tie','n'],
    ['200 项时，直线是 20000 次，虚线已经是 40000 次。大 O（Big O）说的是增长上界，一个小规模的胜负定不了。','At 200 items, the line reaches 20000 and the dashed curve 40000. Big O is a growth bound. A small-input winner does not settle it.','end','square'],
  ]},
  binding:{lecture:[
    ['在 Python 中先让 x 指向装着 3 的列表，再把 x 赋给 y。两条箭头落在同一处。','In Python, bind x to a list holding 3 and assign x to y. Both arrows meet at one list.','assign','same'],
    ['用 y 把里面的 3 改成 8。现在从 x 看也是 8。','Change 3 to 8 through y. Looking through x now also gives 8.','write','x'],
    ['改用复制列表的写法。两条箭头分开，从 x 读到的仍是 3。','Make a list copy instead. The arrows separate. The value through x stays 3.','write','x',{mode:1}],
    ['再看重绑 y。给它一张新列表，原来那一张没被改写。','Now rebind y to a fresh list. The original list is untouched.','write','same',{mode:2}],
    ['换到 C，指针 y 存的是 x 的地址。写入星号 y 指向的位置，才会把 x 改成 8。','In C, pointer y holds the address of x. Assigning through *y updates x to 8.','write','x',{mode:3}],
  ]},
  closure:{lecture:[
    ['make 返回一个计数函数 a。它记着内部的 x，每次调用先加 1 再返回。','make returns a counter a. It retains its local x and increments before returning.','returned','a'],
    ['再调用一次 make 得到 b。两个函数各自从 0 开始。','Call make again to get b. Both counters start at 0 independently.','bound','b'],
    ['先调 a，再调 b，最后调 a。这两次调用 a 依次返回 1 和 2。外层的 30 一直没动。','Call a, then b, then a. The two calls to a return 1 and 2. The outer 30 stays put.','end','a'],
    ['把 b 直接指向 a。现在中间那一次也加在同一个 x 上，最后读到 3。','Alias b to a. Now the middle call updates the same x. The final return is 3.','end','read',{share:1}],
  ]},
}

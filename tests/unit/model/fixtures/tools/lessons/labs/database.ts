import type { Example } from './cases.js'
export const examples:Record<string,Example>={
  dnscache:{lecture:[
    ['第一次查 lab.example，解析器 A 从根问起，根给出顶级域的线索。','Resolver A starts with the root, which points to the top-level domain for lab.example.','root','next'],
    ['顶级域再指向权威服务器。','The top-level domain refers A to the authoritative server.','tld','next'],
    ['权威给出末尾是 8 的地址，A 可以缓存 60 秒。从这时开始计时。','The authoritative answer ends in 8 and may be cached for 60 seconds. Start the clock now.','answer','left'],
    ['10 秒后记录改成末尾 19。A 手里那份还剩 50 秒。','Ten seconds later the record changes to end in 19. A still has 50 seconds left.','change','left'],
    ['再等 20 秒，同时问 A 和从没查过的 B。A 仍答 8，B 查到 19。','Wait 20 more seconds. Ask A and a cold B together. A still says 8 while B finds 19.','again','b'],
    ['把更改后的等待时间拖到 50 秒。原来的 60 秒正好用完，A 也要重新查。','Wait 50 seconds after the change. Exactly 60 seconds have elapsed. A must query again.','again','a',{wait:50}],
  ]},
  rowjoin:{
    setup:['左表的键是 1、2、NULL，右表的键是 1、1、3。先按键相等做 LEFT JOIN。','First join left keys 1, 2 and NULL to right keys 1, 1 and 3 using LEFT JOIN on equality.'],
    ask:['标出最终有几行。','Mark the final row count.'],
    lecture:[
      ['A 的键是 1，分别配上 X 和 Y。B 和 C 没配上，各自留一行。2 加 1 加 1 共 4 行。','A matches X and Y separately. Unmatched B and C each keep one row. That makes four.','end','rows'],
      ['把右表 Z 的键也设为 NULL。等号算出的结果未知，C 和 Z 仍配不上。','Set the key of Z to NULL too. Equality is unknown, so C and Z still do not match.','end','rows',{nullable:1}],
      ['换 INNER JOIN，只留下配上的 A 和 X、A 和 Y 两行。','With INNER JOIN just the A–X and A–Y pairs remain.','end','rows',{outer:0}],
    ],
  },
  bplus:{lecture:[
    ['每片叶子能放 4 个键。先放 2、4、6、8，已经满了。','Each leaf fits four keys. Fill it with 2, 4, 6 and 8.',4,'touched'],
    ['插入 5 时分裂成两片。根里复制了 5，右边的叶子里还留着 5。','Inserting 5 splits the leaf. The root gets a copy of 5. The right leaf keeps its own 5.','fifth','split'],
    ['插完 9 个键，分裂了 3 次，累计要改写索引页 15 页次。读得快也有写入代价。','Nine inserts caused three splits and fifteen logical index page edits. Faster reads can cost writes.','built','touched'],
    ['找 5 到 12。等于根里的 5 要往右走，第一片可以跳过。','Find 5 through 12. Equality with separator 5 goes right, skipping the first leaf.','seek','visited'],
    ['沿叶页向右，扫了 3 片，找到 5、6、8、10、12。','Scan three linked leaves and find 5, 6, 8, 10 and 12.','end','found'],
    ['每页能放 6 个键时，只分裂 1 次，改写 11 页次。区间结果没变。','With room for six keys per page there is one split and eleven edits. The range result stays the same.','end','touched',{order:3}],
  ]},
  snapshot:{lecture:[
    ['账上 A 有 100、B 有 60。查询事务先读 A，记下 100。','The ledger holds 100 in A and 60 in B. Our reader sees 100 in A.','one','first'],
    ['另一个事务把 20 从 A 转到 B。提交以前，账上仍是原来那一对。','A second transaction moves 20 from A to B. Until it commits, others still see the original pair.','private','total'],
    ['一次提交，A 变成 80，B 也同时变成 80。总数仍是 160。','One commit changes both rows to 80. The total remains 160.','commit','total'],
    ['读已提交（Read Committed）下，第 2 次查询读到 B 的新值 80。和原来记下的 100 一加，拼出了账上从没出现过的 180。','At Read Committed, query two sees the new B of 80. Combining it with the earlier 100 gives 180, a total never committed.','end','sum'],
    ['换成可重复读（Repeatable Read），两次查询沿用第一份快照。B 还是 60，两次相加是 160。','Repeatable Read uses the first snapshot for both statements. B still reads as 60. The two add to 160.','end','sum',{isolation:1}],
  ]},
}

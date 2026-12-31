import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  handshake:{lecture:[
    ['TLS 1.3 握手交换公开份额。两边现在都能导出握手流量密钥，浏览器却还没核验站点。','After exchanging public shares in TLS 1.3, both sides can derive handshake traffic keys. The browser has yet to check the site.','shares','shared'],
    ['服务器发来证书和签名证明。看看最上面一行，证书私钥始终只在服务端。','The certificate and signature arrive. The private signing key stays on the server.','proof','sign'],
    ['身份检查通过，完成握手，可以发应用请求。加密连接也不能替你核实页面说的每句话。','Identity checks pass and the handshake finishes. A protected connection cannot establish the truth of page content.','end','send'],
    ['换成证书上的名字对不上站点。即使已有握手密钥，也会在发应用请求之前停下。','Try a name mismatch. Even with handshake keys, the browser stops before sending an application request.','end','send',{name:0}],
  ]},
  httpcache:{lecture:[
    ['从附近 CDN 取文件，往返 20 ms。先给大文件 1 ms，再发 5 ms 的小文件。小文件在第 26 ms 到齐。','The CDN is twenty milliseconds away round trip. After one millisecond of the large file, send the five-millisecond small file. It finishes at twenty-six milliseconds.','small','small'],
    ['大文件共用 80 ms，全部完成仍是 20 加 80 加 5，共 105 ms。','The large file needs eighty milliseconds of service. Both finish in one hundred five milliseconds.','end','both'],
    ['按序发完大文件才轮到小文件，小文件要等到 105 ms。总时间和刚才一样。','With responses in order, the small file waits until 105 ms. Total time is unchanged.','end','small',{h2:0}],
    ['现在浏览器有副本。已过 60 s，刚好等于有效期。验证后内容没变，304 不传正文，仍等 20 ms。','At exactly sixty seconds of age, the copy reaches its freshness lifetime. A 304 sends no body but still costs twenty milliseconds.','end','net',{cached:1}],
    ['同一份副本在 59 s 时可以直接用，网络耗时 0 ms。','At fifty-nine seconds the fresh copy needs zero network time.','end','elapsed',{age:59}],
  ]},
  normalform:{lecture:[
    ['人、课、室这 3 列里，A 课在 1 室，B 课在 2 室。甲两门都选，乙只选 B。','Each row gives a student, course and room. A meets in room one, B in two. Student 1 takes both and student 2 takes B.',0,'n'],
    ['先按人拆开，左边是选课表，右边是人和教室。每个值都保存了。','Split on student. The left has enrollments. The right has students and rooms. Every value is present.','split','joined'],
    ['按甲的名字拼，A 课也配到了 2 室。原表根本没有这行。','Joining on student 1 pairs course A with room two. That row never existed.','extra','extra'],
    ['结果 5 行，比原来多 2 行。','The result has five rows, two extra.','end','joined'],
    ['改成按课拼。课程决定教室，这叫函数依赖（functional dependency）。每条选课只找回原来的教室。','Join on course instead. Course determines room, a functional dependency. Each enrollment recovers its own room.','end','extra',{byStudent:0}],
  ]},
  joincost:{lecture:[
    ['A 有 8 个键，B 每个键有 10 行，共 80 行，C 只留第 1 个键。都按同一列连接。','A has eight keys. B repeats each ten times for eighty rows. C keeps the first key only. Join on this key.',0,'mid'],
    ['先连 A 和 B，逐对比较 8 乘 80 次，留下 80 行。','Join A and B first. Eight times eighty comparisons give eighty rows.','first','first'],
    ['再和 C 比 80 次，共比了 720 次，得到 10 行。','Compare against C eighty more times. Seven hundred twenty checks yield ten rows.','end','total'],
    ['先连 B 和 C，只留下 10 行。80 加 10 乘 8，共比 160 次，结果还是 10 行。','Join B with C first. Only ten rows survive. Eighty plus ten times eight gives 160 checks for the same ten rows.','end','total',{right:1}],
  ]},
  writelog:{lecture:[
    ['把 100 改为 130。第 4 步收到成功回复后立刻断电。数据页还写着 100，但日志里有更新和提交。','Update one hundred to one hundred thirty. Power fails after acknowledgement at step four. The durable page is still one hundred. Both update and commit are logged.','cut','disk'],
    ['恢复时发现页还没有第 1 号更新，按预写日志（WAL）重做到 130。','Recovery sees that the page lacks update one. Redo it from the write-ahead log to get one hundred thirty.','end','redo'],
    ['如果第 2 步后就断电，只有更新没有提交，恢复后仍是 100。','A crash after step two leaves only the update with no commit. Recovery keeps one hundred.','end','disk',{cut:2}],
    ['第 3 步后，提交已落盘，回复还没到。恢复结果已经是 130。','After step three, the commit is durable but unacknowledged. Recovery already yields one hundred thirty.','end','ack',{cut:3}],
  ]},
}

/**
 * 示范课二：免费的演唱会，真的免费吗（机会成本）。给没学过经济学的人。讲完大约 4 分钟，加上学生自己动手，6 到 8 分钟。
 *
 * 课型：弄懂一个道理。主图：星期六下午，几件事只能选一件。新词：机会成本（第 3 段）。
 * 学完换个没见过的情形：排两小时队领一杯免费奶茶。
 */
import type { Lesson, Said } from './types.js'
import { quoted } from './types.js'

const M = 'main'
/** 学生自己选了去打工，就看选了演唱会的朋友。 */
const whoOf = (all: readonly Said[]): string => (all[0] === '去奶茶店帮忙' ? '小林' : '你')
/** 主图里坐在演唱会那边的是谁。 */
const seatOf = (all: readonly Said[]): string => (all[0] === '去奶茶店帮忙' ? 'lin' : 'me')

export const cost: Lesson = {
  topic: '免费的演唱会，真的免费吗',
  parts: [
    {
      title: '星期六下午，只有一个',
      steps: () => [
        { say: '星期六下午，一点到五点，你正好有空。', do: { type: 'scene', id: M, label: '星期六下午选哪一件', parts: [{ id: 'when', is: 'text', x: 50, y: 5, text: '星期六下午' }, { id: 'me', is: 'thing', thing: 'person', x: 50, y: 56, text: '你' }] } },
        { say: '奶茶店老板问你，要不要来帮忙。四个小时，给你 200 块钱。', do: { type: 'grow', target: M, add: [{ id: 'job', is: 'thing', thing: 'shop', x: 21, y: 17, text: '去奶茶店帮忙', note: '4 小时，挣 200 元' }] } },
        { say: '朋友也发来消息，有一场免费的演唱会，正好也是这个时间。', do: { type: 'grow', target: M, add: [{ id: 'show', is: 'thing', thing: 'people', x: 79, y: 17, text: '看演唱会', note: '门票 0 元' }] } },
        { say: '两边你都想去。可是你只有一个人，走不了两条路。', do: { type: 'grow', target: M, add: [{ id: 'l1', is: 'line', from: 'me', to: 'job', arrow: true, text: '？' }, { id: 'l2', is: 'line', from: 'me', to: 'show', arrow: true, text: '？' }] } },
        { say: '先写一句，后面全从这句来：下午只有一个，去了这边，就去不了那边。', do: { type: 'write', id: 'w1', text: '1 个下午 → 只能去 **1 边**' } },
        { say: '你去哪边？没有对错，照你自己的想法选。', do: { type: 'ask', question: '下午只有一个，**你去哪边？**', options: ['去看演唱会', '去奶茶店帮忙'] } },
      ],
    },
    {
      title: '门票写着 0 元',
      steps: (said, all) => {
        const lin = whoOf(all) === '小林'
        return [
          lin
            ? { say: '好，你去奶茶店。你的朋友小林选了另一边，去看演唱会了。我们来看看小林这个下午。', do: { type: 'grow', target: M, change: [{ id: 'l1', look: 'gone' }, { id: 'l2', look: 'gone' }, { id: 'me', look: 'gone' }], add: [{ id: 'lin', is: 'thing', thing: 'person', x: 79, y: 47, text: '小林' }] } }
            : { say: said === null ? '那我替你选一个，去看演唱会。' : `好，${quoted(said, 12)}。`, do: { type: 'grow', target: M, change: [{ id: 'l1', look: 'gone' }, { id: 'l2', look: 'gone' }, { id: 'me', x: 79, y: 47 }] } },
          { say: '门票是 0 块，走路就到，一分钱都没掏。', do: { type: 'grow', target: M, change: [{ id: 'show', look: 'bright', note: '掏的钱：0 元' }] } },
          { say: '我们给这场演唱会记一笔账。掏的钱，0 块。下面我先空一行，等会儿看要不要填。', do: { type: 'write', id: 'w2', text: '**演唱会的账**\n掏的钱：0 元\n还有吗：……？' } },
          { say: `那你觉得，这场演唱会，一共让${whoOf(all)}花掉了多少？先别算，凭感觉说。`, do: { type: 'ask', question: `门票 0 元，走路去。这场演唱会，**一共让${whoOf(all)}花掉多少？**`, options: ['0 元，本来就免费', '200 元', '说不上来'] } },
        ]
      },
    },
    {
      title: '看看没去的那一边',
      steps: (said, all) => {
        const who = whoOf(all)
        return [
          { say: said === '200 元' ? '你已经看到那 200 块了。我们把它画出来。' : '票确实是 0 块。先别急，我们看看没去的那一边。', do: { type: 'grow', target: M, change: [{ id: 'when', look: 'gone' }], add: [{ id: 'mine', is: 'box', x: 50, y: 6, text: said === null ? '还没猜' : `你觉得：${quoted(said.split('，')[0]!, 6)}`, tone: 'mine' }] } },
          { say: `要是${who}去了奶茶店，晚上回家，口袋里会多出 200 块。`, do: { type: 'grow', target: M, change: [{ id: 'job', look: 'bright' }], add: [{ id: 'pay', is: 'thing', thing: 'coins', x: 24, y: 43, text: '200 元' }] } },
          { say: `可是${who}没去。钱包里一分没少，可这 200 块，也没进来。`, do: { type: 'grow', target: M, change: [{ id: 'job', look: 'faint' }, { id: 'pay', text: '没拿到的 200 元', look: 'ghost' }] } },
          { say: '选了演唱会，就放掉了这 200 块。门票不要钱，可这个下午是有价的。', do: { type: 'grow', target: M, add: [{ id: 'swap', is: 'line', from: seatOf(all), to: 'pay', arrow: true, text: '放掉的' }] } },
          { say: '为了选这个，放掉的那个，有个名字，叫机会成本。', do: { type: 'grow', target: M, add: [{ id: 'name', is: 'word', by: 'pay', side: 'below', text: '机会成本', note: '选了这个，就得放掉的那个' }] } },
          { say: `刚才账上空着的那一行，现在填得上了。掏了 0 块，放掉 200 块，所以这场免费的演唱会，让${who}花掉了 200 块。`, do: { type: 'write', id: 'w3', text: '**演唱会的账**\n掏的钱：0 元\n放掉的：**200 元**\n一共：0 + 200 = **200 元**' } },
          { say: '再加一件事。邻居也来问，下午能不能帮忙遛狗，给 80 块。', do: { type: 'grow', target: M, change: [{ id: 'mine', look: 'gone' }], add: [{ id: 'dog', is: 'box', x: 50, y: 20, text: '帮邻居遛狗', note: '挣 80 元' }] } },
          { say: `三件事，只能做一件。${who}还是去看演唱会，这回放掉的是多少？`, do: { type: 'ask', question: `奶茶店 200 元，遛狗 80 元，${who}去看了演唱会。**放掉的是多少？**`, options: ['200 元', '280 元', '80 元'] } },
        ]
      },
      wonder: [
        { q: '没掏钱，怎么也算花了？', title: '不掏钱也算吗', steps: [
          { say: '掏出去的，是花掉的钱。没进来的，是没挣到的钱。晚上数一数，口袋里都是少 200 块。', do: { type: 'scene', id: 'pocket', label: '晚上口袋里有多少', parts: [{ id: 'a', is: 'box', x: 26, y: 24, text: '去奶茶店', note: '晚上口袋里 +200 元' }, { id: 'b', is: 'box', x: 74, y: 24, text: '去演唱会', note: '晚上口袋里 +0 元' }, { id: 'gap', is: 'line', from: 'a', to: 'b', arrow: true }, { id: 'less', is: 'box', x: 50, y: 50, text: '少了 200 元', tone: 'wrong' }] } },
        ] },
        { q: '我本来就不想打工呢？', title: '不想打工的话', steps: [
          { say: '那奶茶店就不是你放掉的东西。想一想：不看演唱会，你真的会去干什么？在家睡觉，那放掉的就是这一觉。', do: { type: 'write', id: 'nap', style: 'example', text: '不看演唱会，我会去：**睡一下午**\n放掉的就是：**这一觉**' } },
          { say: '每个人放掉的不一样，所以同一场演唱会，每个人的机会成本也不一样。' },
        ] },
      ],
    },
    {
      title: '下午只有一个',
      steps: (said, all) => {
        const who = whoOf(all)
        return [
          { say: said === '280 元' ? '把两份工钱加起来，很多人都会这么算。可是你看，下午只有一个。' : said === '200 元' ? '是 200。为什么不加上那 80？因为下午只有一个。' : '放掉的是 200。为什么不是别的数？因为下午只有一个。', do: { type: 'grow', target: M, change: [{ id: 'job', look: 'plain' }, { id: 'dog', look: 'bright' }] } },
          { say: `就算不看演唱会，${who}也没法又去奶茶店，又去遛狗。只能去一边，当然去给得多的那边。`, do: { type: 'grow', target: M, change: [{ id: 'dog', look: 'faint' }] } },
          { say: '所以放掉的只算一个，就是没选的里面最好的那个。', do: { type: 'grow', target: M, change: [{ id: 'name', note: '没选的里面，最好的那个' }] } },
          { say: '写下来对一对：200 和 80，挑大的那个，不是加起来。因为那两份工，本来就不能都做。', do: { type: 'write', id: 'w4', text: '机会成本 = 没选的里面，**最好的那个**\n200 和 80 → 算 **200**，不是 200 + 80' } },
          { say: '这么说，演唱会要花掉 200 块。那是不是就不该去了？', do: { type: 'ask', question: `去看这场演唱会，机会成本是 200 元。**${who}该不该去？**`, options: ['不该去，太亏了', '该去，开心就行', '要看情况'] } },
        ]
      },
      wonder: [
        { q: '两件事能一起做呢？', title: '能一起做', steps: [
          { say: '能一起做，就没有放掉谁。边洗碗边听歌，听歌这件事，几乎不花你什么。', do: { type: 'write', id: 'both', style: 'example', text: '洗碗 ＋ 听歌：**一起做，没放掉谁**\n奶茶店 ＋ 演唱会：**只能选一个**' } },
        ] },
        { q: '写作业也有机会成本吗？', title: '写作业放掉了什么', steps: [
          { say: '有。这一个小时写作业，就不能打球，也不能睡觉。你最想做的那一件，就是写作业的机会成本。', do: { type: 'scene', id: 'home', label: '一个小时只能做一件事', parts: [{ id: 'w', is: 'box', x: 50, y: 14, text: '写作业 1 小时', look: 'bright' }, { id: 'g', is: 'box', x: 26, y: 46, text: '打球', note: '最想做的', look: 'ghost' }, { id: 's', is: 'box', x: 74, y: 46, text: '睡觉', look: 'faint' }, { id: 'out', is: 'line', from: 'w', to: 'g', arrow: true, text: '放掉的' }] } },
        ] },
      ],
    },
    {
      title: '去不去，自己称一称',
      steps: (said, all) => {
        const who = whoOf(all)
        return [
          { say: said === '要看情况' ? '对，要看情况。看什么情况呢？拿两样东西比一比。' : said === '不该去，太亏了' ? '先别急着说亏。放掉 200 块，可是也看到了演唱会。得拿两样比一比。' : said === '该去，开心就行' ? '开心当然要算进去。那开心值多少？拿两样比一比。' : '去不去，得拿两样东西比一比。', do: { type: 'grow', target: M, clear: true, change: [{ id: 'pay', x: 21, y: 26, text: '放掉的 200 元', look: 'plain' }, { id: 'show', x: 79, y: 26, text: '这场演唱会', note: `在${who}心里值多少？`, look: 'plain' }], add: [{ id: 'vs', is: 'text', x: 50, y: 26, text: '比一比' }] } },
          { say: `心里值多少，可以这么问自己：要是这张票要钱，${who}最多肯掏多少？`, do: { type: 'grow', target: M, add: [{ id: 'hint', is: 'text', x: 50, y: 48, text: '要是票要钱，最多肯掏多少？' }] } },
          { say: '盼了三年的歌手，掏 300 都肯。那就去，300 比 200 多，值。', do: { type: 'grow', target: M, change: [{ id: 'hint', look: 'gone' }, { id: 'show', note: '盼了三年，肯掏 300 元' }, { id: 'vs', text: '300 > 200' }], add: [{ id: 'yes', is: 'box', x: 50, y: 55, text: '去演唱会', look: 'bright' }] } },
          { say: '要是就随便听听，最多肯掏 50。那放掉 200 去听，就不划算了。', do: { type: 'grow', target: M, change: [{ id: 'show', note: '随便听听，最多 50 元' }, { id: 'vs', text: '50 < 200' }, { id: 'yes', text: '去奶茶店' }] } },
          { say: '两种情形写在一起看。它不是叫你别玩，它是让你看清楚，这个下午，你是拿什么换的。', do: { type: 'write', id: 'w5', text: '值 300 > 放掉 200 → **去**\n值 50 < 放掉 200 → **不去**' } },
          { say: '换你来说。奶茶店搞活动，15 块钱一杯的奶茶，免费送，不过要排两个小时的队。朋友说，白给的，不喝白不喝。你怎么讲？', do: { type: 'ask', question: '15 元的奶茶**免费送**，要排 **2 小时**的队。\n朋友说：白给的，不喝白不喝。你会怎么讲？' } },
        ]
      },
      wonder: [
        { q: '这里只算钱，开心不算吗？', title: '开心也算', steps: [
          { say: '算。累不累、开不开心，都要放进来比。这节课先用钱，是因为钱好比大小。', do: { type: 'write', id: 'more', style: 'careful', text: '真选的时候，两边都不只有钱：\n奶茶店：**＋200 元**，也会累\n演唱会：**0 元**，但是开心' } },
        ] },
      ],
    },
    {
      title: '白给的奶茶',
      steps: (said) => [
        said === null
          ? { say: '那我来讲，你听听有没有道理。省下来的，是一杯奶茶，15 块。', do: { type: 'grow', target: M, clear: true, add: [{ id: 'tea', is: 'thing', thing: 'shop', x: 24, y: 24, text: '免费奶茶', note: '省下 15 元' }] } }
          : { say: '你是这么讲的，我记在板上了。我也讲一遍，你自己对一对。省下来的，是一杯奶茶，15 块。', do: { type: 'grow', target: M, clear: true, add: [{ id: 'told', is: 'box', x: 50, y: 60, text: `你讲的：${quoted(said, 26)}`, tone: 'mine' }, { id: 'tea', is: 'thing', thing: 'shop', x: 24, y: 24, text: '免费奶茶', note: '省下 15 元' }] } },
        { say: '付出去的，是两个小时。照刚才的工钱，四小时 200，两小时就是 100 块。', do: { type: 'grow', target: M, add: [{ id: 'hours', is: 'thing', thing: 'coins', x: 76, y: 24, text: '排队 2 小时', note: '够挣 100 元' }, { id: 'swap2', is: 'line', from: 'hours', to: 'tea', arrow: true, text: '换来' }] } },
        { say: '拿 100 块，去换 15 块。这杯奶茶，一点也不便宜。', do: { type: 'grow', target: M, change: [{ id: 'swap2', text: '100 换 15' }, { id: 'hours', look: 'bright' }] } },
        { say: '照刚才那样，也给奶茶记一笔账。', do: { type: 'write', id: 'w6', text: '**奶茶的账**\n换来：15 元\n放掉的：200 ÷ 4 × 2 = **100 元**\n15 < 100 → 不划算' } },
        { say: '不过，要是那两个小时你本来就闲着，或者正好想跟朋友站着聊天，那放掉的就很少，排一排也行。', do: { type: 'grow', target: M, change: [{ id: 'hours', text: '本来就闲着', note: '放掉的很少', look: 'faint' }, { id: 'swap2', text: '换来' }] } },
        { say: '下次看见「免费」两个字，先问自己一句：我拿什么换的？', do: { type: 'write', id: 'sum', style: 'key', text: '# 免费的，也可能很贵\n- 看**放掉了什么**，不只看掏了多少\n- 放掉的只算一个：没选的里面**最好的那个**\n- 换来的更值，就去' } },
      ],
    },
  ],
}

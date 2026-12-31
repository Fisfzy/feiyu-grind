import type { Example,Pair } from './cases.js'
export const subject:Pair=['音乐','Music']
export const examples:Record<string,Example>={
  temperament:{lecture:[
    ['上面是 220 Hz，下面高 1 个半音。只过了 12 ms，下面已经多走了一点，频率增加了约 13.08 Hz。','At 220 Hz, going up 1 semitone adds about 13.08 Hz. After 12 ms the wave in the bottom graph is already ahead.','end','difference'],
    ['现在从 440 Hz 起步，还是升 1 个半音。这次增加约 26.16 Hz，正好是刚才的 2 倍。','Now start at 440 Hz. A rise of 1 semitone adds about 26.16 Hz, twice the previous increase.','end','difference',{base:440}],
    ['把 1 个半音改成 12 个。上图每走完 1 个周期，下图走完 2 个，正好高 1 个八度。','Raise the pitch by 12 semitones, or 1 octave. The wave in the bottom graph completes 2 cycles for every 1 in the top graph.','slower','ratio',{steps:12}],
  ]},
  beats:{lecture:[
    ['跟着 440 Hz 的箭头一起转，看 442 Hz 那支。过了 0.25 s，它多转了半圈。两支箭头正相反，振幅合起来是 0。','Follow the 440 Hz arrow. By 0.25 s the 442 Hz arrow has gained half a turn. They point in opposite directions and cancel.','trough','amplitude'],
    ['到 0.5 s，快的那支多转了整整 1 圈。两支又同向，曲线回到峰顶。','By 0.5 s the faster one has gained a whole turn. The arrows line up and the envelope is back at its peak.','peak','amplitude'],
    ['从 0 s 到 1 s，曲线走了 2 个完整起伏，所以拍频是 2 Hz。','In 1 s the envelope rises and falls 2 times. The beat frequency is 2 Hz.','end','hz'],
    ['把频差调到 0。两支始终同向，合成振幅保持在 2，没有拍。','Set the frequency difference to 0. The arrows stay aligned, so the amplitude holds at 2 and the beats disappear.','end','amplitude',{gap:0}],
  ]},
  polyrhythm:{
    setup:['外圈均匀敲 4 下，内圈均匀敲 6 下。两圈从顶上同时开始。','The outer ring plays 4 evenly spaced hits and the inner ring plays 6. Both start at the top.'],
    ask:['算上开头，下一圈开始前，两边同时敲了几次？','Count the start. How many hits coincide before the next lap?'],
    lecture:[
      ['看两条短线。开头碰上 1 次，半圈又碰上 1 次。绕回顶上就算下一圈了。','Look at the two bridges. They meet at the start and halfway round. Returning to the top starts a new lap.','end','count'],
      ['内圈改成 5 下，外圈还是 4 下。除了开头，这次没有哪一对在同一个方向。','Change the inner layer to 5 against 4. This time only the starting hits point in the same direction.','end','count',{inner:5}],
    ],
  },
}

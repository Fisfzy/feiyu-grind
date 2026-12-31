import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  twoslit:{lecture:[
    ['两缝间隔 100 µm，波长 500 nm。先看屏幕正中。单开一缝的光强（intensity）算 1，两缝同相叠加就有 4。','With spacing 100 µm and wavelength 500 nm, start at the center. One slit gives unit intensity. In phase the two give 4.','zero','intensity'],
    ['移到光程差（path difference）250 nm 的地方。两束光正好差半个周期，振幅抵消，光强变成 0。','Move to a path difference of 250 nm. Half a cycle apart, the amplitudes cancel and the intensity is zero.','dark','delay'],
    ['在同一处遮掉一缝。原来的暗纹亮到了 1。','At the same spot, cover one slit. The former dark fringe brightens to 1.','dark','intensity',{block:1}],
    ['回到正中，光强还是 1。这里从 4 降到了 1，只剩 1/4。','Go back to the center. Still 1. Here it fell from 4 to a quarter of that.','zero','intensity'],
  ]},
  grating:{lecture:[
    ['波长 500 nm，缝宽 10 µm。单缝衍射（single-slit diffraction）的第 1 个暗纹出现在角度正弦为 0.05 的位置。','At 500 nm with a 10 µm slit, the first single-slit minimum occurs where the sine of the angle is 0.05.','dark','min'],
    ['把缝宽减半。现在要走到 0.1 才第一次变暗，中央亮斑在这把尺上宽了 1 倍。','Halve the slit width. The first zero is now at 0.1. On this scale the central band is twice as wide.','probe','min',{width:5}],
    ['恢复 10 µm，排 4 条缝，中心距 20 µm。光栅（grating）第 1 级落在 0.025。','Return to 10 µm and use four slits at a 20 µm pitch. The first grating order is at 0.025.','peak','intensity',{width:10,count:4}],
    ['到 0.05，各缝同相，可单缝本身在这里给出 0。所以第 2 级不见了。','At 0.05 the slits are in phase, but each gives zero. The second order is missing.','dark','envelope'],
  ]},
  malus:{
    setup:['第 1 片偏振片（polarizer）的轴水平，出光算 100%。末片竖直，先在中间插一片 45° 的。','The first polarizer gives horizontal light at 100%. The last is vertical. First insert a 45° polarizer between them.'],
    ask:['把末片后还能剩下的光强标在下面。','Mark the intensity after the last sheet.'],
    lecture:[
      ['透过中间片，先剩一半。再和末片差 45°，剩下这一半的一半，最后是 25%。','Half survives the middle sheet. The next 45° turn transmits half of that half, leaving 25%.',undefined,'final'],
      ['抽掉中间片，水平光直接照在竖直片上，光强变成 0。','Remove the middle sheet. Horizontal light reaches the vertical analyzer directly and the output drops to zero.','end','final',{insert:0}],
      ['插回去。中间片把透过的光转到自己的轴向，下一片看到的方向也就变了。','Reinsert the sheet. The transmitted field now lies along its axis, changing the angle at the next sheet.','via','middle',{insert:1}],
      ['拖中间的轴，试试转到 0° 和 90°。这两处都会让相邻两片互相垂直。','Try rotating the middle axis to 0° or 90°. Either setting leaves two adjacent sheets crossed.','end','final'],
    ],
  },
  lightclock:{lecture:[
    ['光钟（light clock）的上下镜相距 3 m。地面看钟以 0.6c 向右走。下镜刚发出一个光点。','The mirrors of a light clock are 3 m apart. In the lab it moves right at 0.6c. The lower mirror emits a pulse.','start','x'],
    ['碰到上镜时，地面看镜子已经向右走了 2.25 m。斜边长 3.75 m，车内测得光只走了 3 m。','At reflection the lab sees the mirror 2.25 m farther right. The diagonal measures 3.75 m while the rider measures 3 m.','top','travel'],
    ['两边光速相同。回到下镜，车内约过 20.01 ns，地面约过 25.02 ns。多出的 1/4 来自光走的路更长。','Light speed agrees. At return, about 20.01 ns have elapsed on board and 25.02 ns in the lab. The lab path is a quarter longer.','tick','lab'],
  ]},
  simultaneity:{lecture:[
    ['A 和右边 4 光秒处的 B 在地面同时闪光。看穿过 A 的等时线（line of simultaneity），它也穿过 B。','A and B, four light-seconds to its right, flash together on the ground. The line of simultaneity through A passes through B.','ground','dt'],
    ['换到向右 0.6c 的参考系。B 落在蓝线下，按这套同步钟读，B 比 A 早了 3 s。','Switch to a frame moving right at 0.6c. B lies below the blue line. Synchronized clocks in this frame say B was 3 s earlier.','moving','dt'],
    ['速度反向再看，B 变成晚 3 s。这里比较的是事件时刻，光传到眼前的时间已经扣掉。','Reverse velocity. B is now 3 s later. These are event times, corrected for signal travel.','moving','dt',{beta:-.6}],
    ['把 B 改到地面晚 5 s。光有足够时间从 A 赶到 B，这时调速度也翻转不了先后。','Move B to 5 s later on the ground. Light can reach B from A in time. No allowed velocity can reverse that order.','moving','interval',{dt:5}],
  ]},
}

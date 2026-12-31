import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  actionpath:{lecture:[
    ['1 kg 物块连着劲度 1 N/m 的弹簧，真实位置是 sin t 米。从 0 走到 −1 m，用时 3π/2 秒。','A 1 kg mass on a 1 N/m spring follows sin t in meters. It moves from 0 to −1 m in 3π/2 seconds.','start','x'],
    ['让虚线在途中鼓起一个半波，最高多出 1 m。两端没动，作用量却少了约 0.6545 J·s。','Add a half wave of height 1 m. The endpoints stay put but the action drops by about 0.6545 J·s.','end','diff'],
    ['改成两个半波，仍然同时抵达。现在作用量多了约 0.9163 J·s。','Use two half waves in the same interval. Now the action rises by about 0.9163 J·s.','end','diff',{mode:2}],
    ['扰动改为一半，差值只剩约 0.2291 J·s。固定端点时，一阶变化消失，二阶变化能有两种符号。','Halve the perturbation. The difference falls to about 0.2291 J·s. With fixed endpoints the first variation vanishes, but the second can have either sign.','end','diff',{bend:.5}],
  ]},
  phasespace:{lecture:[
    ['两个初态都在 1 m 处，动量分别为 1 和 −1 kg·m/s。在相空间里，它们一开始就分开了。','Both start at 1 m but their momenta are 1 and −1 kg·m/s. They start apart in phase space.','start','p'],
    ['1 kg 物块配 4 N/m 的弹簧。过四分之一周期，甲到 0.5 m，乙到 −0.5 m。','Use a 1 kg mass and a 4 N/m spring. After a quarter cycle A reaches 0.5 m, B reaches −0.5 m.','quarter','x'],
    ['半个周期后都在 −1 m，动量又相反。围着甲的小框面积一直是 0.6 乘 0.8，等于 0.48 J·s。','Halfway both are at −1 m with opposite momenta. The box around A keeps area 0.6 times 0.8, or 0.48 J·s.','half','area'],
    ['把弹簧撤掉。不同动量让框越拉越斜，可面积还是 0.48 J·s。','Remove the spring. Different momenta shear the box, yet its area stays 0.48 J·s.','end','area',{k:0}],
  ]},
  noether:{lecture:[
    ['1 kg 物块从 (1, 0) m 出发，两向初速都是 1 m/s。两向劲度同为 1 N/m，转过任意角度势能都一样。','A 1 kg mass starts at (1, 0) m with velocity (1, 1) m/s. Both stiffnesses are 1 N/m. Rotating the plane preserves the potential.','start','L'],
    ['八分之一周期后，水平动量变为 0，角动量仍为 1 kg·m²/s。','One eighth of a cycle later the horizontal momentum reaches 0 while angular momentum stays 1 kg·m²/s.','change','px'],
    ['只把横向劲度改成 4 N/m。等高线变椭圆，同一刻角动量约 1.768，机械能仍是本次起点的 3 J。','Raise horizontal stiffness to 4 N/m. The contours turn elliptical. At the same time angular momentum is about 1.768, and energy remains at its new initial 3 J.','change','L',{kind:2}],
    ['恢复圆对称，改成在这一刻把两向劲度都翻倍。外界输入 1.25 J，角动量没有跳变。','Restore circular symmetry and double both stiffnesses at this instant. The switch adds 1.25 J without a jump in angular momentum.','change','work',{kind:3}],
    ['横向改成自由运动。等高线水平，横向动量一直是 1 kg·m/s。','Now free the horizontal direction. Horizontal contours go with constant horizontal momentum of 1 kg·m/s.','end','px',{kind:0}],
  ]},
  doublebob:{lecture:[
    ['两根杆各 1 m，两球各 1 kg，从静止开始。甲的两杆起角是 120° 和 −10°。乙只把上杆多转 0.1°，下球相距约 1.75 mm。','Use 1 m rods and 1 kg bobs. Release from rest at 120° and −10°. Turn only the other top rod 0.1° more. The lower tips start about 1.75 mm apart.','start','gap'],
    ['4 秒后两颗下球相距约 1.7 cm。再过一会儿，差别会更明显。','At 4 seconds the lower bobs are about 1.7 cm apart. Keep watching as the difference grows.','half','gap'],
    ['到 8 秒，间距约 1.145 m。再把计算步长减半核对，粗细两种算法的末端位置最大差约 0.000017 m。','At 8 seconds the gap is about 1.145 m. Comparing two step sizes gives a peak tip discrepancy of about 0.000017 m.','end','error'],
    ['让两个起角完全相同，按原样重放。现在两颗下球一直重合。','Make the initial angles identical and replay. The lower bobs now stay together.','end','gap',{gap:0}],
  ]},
  normalmodes:{setup:['两块各 1 kg，外弹簧各 1 N/m，中间弹簧先取 1.5 N/m。甲向右拉开 1 m，乙在平衡位置，同时松手。向右为正。','Each block is 1 kg. Outer springs are 1 N/m, the link starts at 1.5 N/m. Release A at +1 m and B at 0. Right is positive.'],
    ask:['过 π 秒，乙相对平衡位置的位移是多少？','Where is B relative to equilibrium after π seconds?'],lecture:[
      ['同相分量过了半个周期，变成 −0.5 m。反相分量过了一整圈，回到 0.5 m。相减得到乙的位移 −1 m。','The common mode completes half a cycle to −0.5 m. The opposite mode completes a full cycle to 0.5 m. Subtract to get −1 m for B.','half','right'],
      ['这时乙和右弹簧只占 0.5 J。另有 0.75 J 在中间弹簧里，合计 1.25 J。','B and its outer spring hold 0.5 J. The link stores 0.75 J. Together they account for 1.25 J.','half','total'],
      ['只取下中间弹簧，乙从未受力，过 π 秒仍在原位。','Remove just the coupling spring. B feels no force and stays at its starting point after π seconds.','half','right',{link:0}],
    ]},
}

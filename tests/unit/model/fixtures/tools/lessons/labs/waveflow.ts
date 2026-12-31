import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  standing:{lecture:[
    ['长 1 m 的弦上，波速 20 m/s。第 2 谐波（second harmonic）的频率是 20 Hz。正中是波节，但此刻弦在这里有斜率，仍存着弹性势能。','On a 1 m string at 20 m/s, the second harmonic has frequency 20 Hz. The midpoint node has nonzero slope here, so it stores elastic energy.','bow','elastic'],
    ['过 1/4 周期，正中向右的波给出 +1 mm，向左的波给出 −1 mm。相加还是 0。','A quarter period later the right-going wave contributes +1 mm at the center and the left-going wave −1 mm. They sum to zero.','line','right'],
    ['再过 1/4 周期，合成曲线反向。波节没动，斜率却反了号。','Another quarter period inverts the string. The node stays still but its slope reverses.','flip','y'],
    ['把探针移到 0.25 m。弦回到直线时，这里动能密度最大。','Move the probe to 0.25 m. As the string straightens, kinetic energy density here reaches its maximum.','line','kinetic',{probe:25}],
  ]},
  doppler:{lecture:[
    ['声速 340 m/s，声源以 85 m/s 直冲接收点，发出 300 Hz。前方相邻波面隔 0.85 m，所以收到 400 Hz。','Sound travels at 340 m/s. A 300 Hz source approaches at 85 m/s. Fronts are 0.85 m apart ahead, giving 400 Hz.','before','pitch'],
    ['距离只剩一半，波面间距照旧。多普勒效应（Doppler effect）在这段给出同一个 400 Hz。','At half the distance the spacing is unchanged. The Doppler-shifted pitch is still 400 Hz.','near','spacing'],
    ['经过以后，波面间距变为 425 除以 300 m，收到 240 Hz。','After passage, spacing is 425 divided by 300 meters. The receiver gets 240 Hz.','end','pitch'],
    ['速度换成 510 m/s。声源超过了先前的波面，包络半角约 41.81°，这时要看马赫角（Mach angle）。','Try 510 m/s. The source outruns older fronts. The envelope has a Mach half-angle of about 41.81°.','end','angle',{velocity:510}],
  ]},
  bernoulli:{lecture:[
    ['水从入口 10 cm² 以 2 m/s 流进等高管子。每秒流进 2 L，入口静压（static pressure）为 120 kPa。','Water enters a level pipe at 2 m/s through 10 cm². Flow is 2 L/s and inlet pressure is 120 kPa.','start','flow'],
    ['到中间，截面变成 7.5 cm²。每秒仍要通过 2 L，速率升到约 2.67 m/s。','At the midpoint area is 7.5 cm². Passing the same 2 L/s takes about 2.67 m/s.','mid','speed'],
    ['出口只剩 5 cm²，速率 4 m/s。动压从 2 升到 8 kPa，静压降到 114 kPa，总和仍是 122 kPa。','At 5 cm² the flow reaches 4 m/s. Dynamic pressure rises from 2 to 8 kPa. Static pressure falls to 114 kPa. Together they still give 122 kPa.','end','static'],
  ]},
  kineticbox:{lecture:[
    ['取 1 mol、摩尔质量 28 g/mol 的理想气体，300 K，体积 24 L。最概然速率约 422 m/s，方均根速率（RMS speed）约 517 m/s。','Take one mole at 300 K in 24 L with molar mass 28 g/mol. Most probable speed is about 422 m/s. RMS speed is about 517 m/s.','start','rms'],
    ['看箱里的点。快慢不同，撞墙时都改变动量。把这些冲量按时间和墙面积平均，可以估压强。','Different speeds give different momentum changes at the walls. Divide the impulse sum by elapsed time and wall area to estimate pressure.','travel','wall'],
    ['96 个样本给出的估计会波动。整箱的理论值是 8.314 乘 300 再除以 24，约 103.9 kPa。','The estimate from 96 samples fluctuates. Theory gives 8.314 times 300 divided by 24, about 103.9 kPa.','end','pressure'],
    ['温度翻到 600 K，压强翻倍，方均根速率只乘 √2。','At 600 K pressure doubles but RMS speed grows only by √2.','end','rms',{temp:600}],
  ]},
}

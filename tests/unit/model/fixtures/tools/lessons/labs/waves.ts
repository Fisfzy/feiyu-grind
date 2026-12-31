import type {Example,Pair} from './cases.js'

export const subject:Pair=['电工基础','Electrical engineering']
export const examples:Record<string,Example>={
  rcswitch:{
    p:{cut:Math.LN2},
    setup:['初始未充电。10 V 经 1 kΩ 给 1000 µF 电容充电，过 ln 2 秒换到另一个 1 kΩ 电阻放电。',
      'An empty 1000 µF capacitor charges from 10 V through 1 kΩ. At ln 2 seconds we switch to a second 1 kΩ resistor.'],
    ask:['刚换到 B，电容电压是多少？在蓝色纵轴上标出来。','Mark the capacitor voltage just after switching to B on the blue scale.'],
    lecture:[
      ['电源已经断开。先在电压图上标出换路瞬间的位置。','The source is disconnected. Mark the voltage at the instant of switching.',undefined,'v'],
      ['两个支路在同一个 5 V 的点交接。有限电流来不及让极板电荷突然改变。','The two curves meet at 5 V. A finite current cannot move charge off a plate in zero time.','switch','edge'],
      ['再看下图。空心点是流入上板的 5 mA，实心点是流出的 5 mA。两点之间没有斜坡。','Look below. The open dot shows 5 mA entering the top plate. The filled dot shows 5 mA leaving. There is no ramp between them.','switch','i'],
      ['放电 1 秒，刚好经过一个时间常数。现在剩下 5 V 的 1/e，约 1.84 V。','One second is one discharge time constant here. The voltage has fallen to 5/e, about 1.84 V.','later','v'],
      ['只把放电电阻加倍。起点仍是 5 V，刚换路时流出的电流却减半了。','Double only the discharge resistance. We still start at 5 V, but the initial outward current is halved.','switch','right',{rd:2000}],
      ['同样等 1 秒，这次只过了半个时间常数，还剩约 3.03 V。','Wait the same second. Only half a time constant has passed, so about 3.03 V remains.',Math.LN2+1,'v'],
      ['自己试时拖金色标记，把换路推迟到第 1 秒。再沿下方时间轴来回拖，看两条曲线怎样接续。','Try moving the gold switch mark to 1 s. Scrub the lower time axis across it and compare the two traces.','switch','edge',{cut:1}],
    ],
  },
  acphasor:{
    setup:['单相串联 RLC，50 Hz，电流有效值 1 A。电阻、电感和电容两端的交流电压表分别读 30 V、60 V、20 V。',
      'In a single-phase 50 Hz series RLC circuit, the current is 1 A RMS. The meters across R, L and C read 30 V, 60 V and 20 V.'],
    ask:['电源两端的交流电压表会读多少？先在刻度上标出来。','What would a meter across the source read? Mark the RMS voltage.'],
    lecture:[
      ['三只表的读数都为正。先猜电源表上的数字。','All three meters show positive numbers. Predict the source reading.',undefined,'rms'],
      ['电流到达正峰时，电阻分压也到峰顶。此刻另外两个分压都是零。','At the current crest, the resistor voltage also peaks. Both other voltages are zero.','start','vr',{probe:1}],
      ['再走四分之一周期。电流过零，电感分压却在负峰，约 −84.85 V。','A quarter cycle later, current is zero but the inductor voltage is at its negative peak, about −84.85 V.','quarter','vl',{probe:2}],
      ['此刻电容给出约 +28.28 V。两支反向箭头相抵，电源瞬时值约 −56.57 V。','At that instant the capacitor gives about +28.28 V. The two opposing arrows leave about −56.57 V at the source.','quarter','vc',{probe:3}],
      ['看蓝箭头的尖端。电源峰值约为 70.71 V。正弦峰值除以根号二，电压表读 50 V。','Follow the blue tip. Its peak is about 70.71 V. Divide a sinusoidal peak by √2 to get the 50 V reading.','peak','peak',{probe:0}],
      ['用有效值算同一个三角形。60 减 20 得 40，与 30 垂直，斜边正好是 50 V。','Use RMS lengths in the same triangle. Subtract 20 from 60. The perpendicular legs are 40 and 30, giving 50 V.','cycle','rms'],
      ['保持电流有效值，把容抗调到 60 Ω。两支箭头现在完全抵消，电源和电流一起过零。','Keep the RMS current fixed. Set capacitive reactance to 60 Ω. The two arrows cancel, so the source and current cross zero together.','quarter','v',{xc:60}],
      ['自己试时再增大容抗。看电流和电源电压，哪一个先到正峰？','Raise the capacitive reactance further. Which reaches its crest first, current or source voltage?','cycle','phase',{xc:80}],
    ],
  },
  slipmotor:{
    setup:['50 Hz 四极异步电机，额定转差率 4%。先忽略损耗，设小转差区内转差率与负载转矩成正比。轴上加半载。',
      'A four-pole 50 Hz induction motor has 4% slip at rated torque. Start at half torque. Neglect losses and assume slip is proportional to torque near synchronous speed.'],
    ask:['半载时转子每分钟转多少圈？在图上标出来。','Mark the steady rotor speed at half load in revolutions per minute.'],
    lecture:[
      ['蓝标跟着磁场转完 1 圈，跟着轴走的橙标还差一点。半载时，转子每分钟比磁场少转 30 圈。','When the blue field marker completes a turn, the orange shaft marker is still short of it. At half load the rotor makes 30 fewer turns per minute.',undefined,'rpm'],
      ['四极就是两对极。20 毫秒走完一个电周期，蓝三角只绕了半圈。磁场每分钟转 1500 圈。','Four poles make two pairs. One electrical cycle takes 20 ms. The blue mark turns only half a revolution. The field makes 1500 turns per minute.','cycle','mechanical'],
      ['半载对应 2% 转差，转子每分钟少转 30 圈，转速为 1470。磁场刚转一圈时，转子落后 7.2 度。','Half torque gives 2% slip. The rotor makes 30 fewer turns per minute, or 1470 r/min. It falls 7.2° behind in one field turn.','turn','rpm'],
      ['换到满载稳态，从对齐处再走 40 毫秒。蓝三角回到原处，转子现在每分钟转 1440 圈，落后 14.4 度。','Compare full load from alignment over the same 40 ms. Blue returns to its starting point. The rotor now runs at 1440 r/min and trails by 14.4°.','turn','rpm',{load:100}],
      ['四圈后累计落后 57.6 度。转差率依然是 4%，随时间增长的是两标记之间的角度。','After four turns the gap has grown to 57.6°. The angular lag accumulates while slip stays at 4%.','end','gap'],
      ['卸下负载。忽略损耗的理想极限下，两标记始终对齐。','Remove the load. In the lossless limit the marks stay aligned.','end','slip',{load:0}],
      ['实际空载也要克服损耗。把空载转差设成 0.4%，转子现在每分钟转 1494 圈。','A real motor has losses even without a shaft load. Set no-load slip to 0.4%. The rotor now turns at 1494 r/min.','end','rpm',{idle:.4}],
      ['保留这点损耗，再回半载。沿橙线读两端的中点，看看转速和第一次半载相差多少。','Keep these losses and restore half load. Read the midpoint of the orange line. How does this speed compare with the first half-load trial?','turn','rpm',{load:50}],
    ],
  },
}

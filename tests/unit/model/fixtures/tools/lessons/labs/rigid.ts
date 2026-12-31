import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  rollrace:{
    setup:['坡长 7 m，倾角 30°。同半径的实心球、实心圆柱、薄圆环同时从静止滚下，都不打滑。','A 7 m ramp slopes at 30°. A solid sphere, solid cylinder and thin hoop of equal radius roll from rest without slipping.'],
    ask:['1 kg 的球、2 kg 的圆柱、10 kg 的圆环，点你认为会最先到的那一行。','Choose a winner. The sphere is 1 kg, cylinder 2 kg and hoop 10 kg.'],
    lecture:[
      ['实心球用了 2 s。圆柱约 2.07 s，最重的圆环约 2.39 s。','The solid sphere finishes in 2 s, the cylinder in about 2.07 s and the heavy hoop in about 2.39 s.',undefined,'ball'],
      ['退到球刚到的时候。圆环走了 4.9 m，它的平动动能和转动动能各占一半。','Go back to the sphere’s finish. The hoop covered 4.9 m. Its kinetic energy is split equally between translation and rotation.','finish0','progress'],
      ['把圆环从 10 kg 换成 1 kg。这 2 s 它仍然走 4.9 m。决定分配比例的是质量相对转轴怎么分布。','Reduce the hoop to 1 kg. In 2 s it still travels 4.9 m. The ratio depends on how mass is distributed about the axis.','finish0','progress',{ring:1}],
    ],
  },
  spinwork:{lecture:[
    ['两块砝码各 1 kg，离轴各 1 m，底座惯量忽略。角速度 2 rad/s，角动量（angular momentum）是 4 kg·m²/s。','Two 1 kg masses each sit 1 m from a negligible hub. At 2 rad/s the angular momentum is 4 kg·m²/s.','start','L'],
    ['往里拉，转动惯量（moment of inertia）减小。没有外力矩，转速就要提高。','Pull inward. The moment of inertia shrinks and, with zero external torque, rotation speeds up.','mid','omega'],
    ['半径收成 0.5 m，角速度变成 8 rad/s。转动动能从 4 J 增至 16 J，多的 12 J 来自拉动做功。','At 0.5 m the spin reaches 8 rad/s. Rotational energy rises from 4 J to 16 J. The pull supplied 12 J of work.','end','delta'],
  ]},
  energytrack:{p:{gravity:10},lecture:[
    ['2 kg 的车从 2 m 高处松手，g 取 10 m/s²。起点有 40 J 的重力势能（gravitational potential energy）。','Release a 2 kg cart from 2 m with g = 10 m/s². Initial gravitational potential energy is 40 J.','top','H'],
    ['到坡底还没碰到粗糙路面，40 J 全成了动能。','At the bottom, just before the rough strip, all 40 J are kinetic.','bottom','K'],
    ['摩擦力 0.25 乘 2 乘 10，得到 5 N。走 2 m，10 J 转为内能。','Friction is 0.25 times 2 times 10, or 5 N. Over 2 m it converts 10 J to thermal energy.','touch','heat'],
    ['剩下的 30 J 存进劲度系数为 60 N/m 的弹簧，刚好压缩 1 m。','The remaining 30 J go into a 60 N/m spring. Compression reaches 1 m.','end','x'],
  ]},
  forceddrive:{lecture:[
    ['1 kg 小球，劲度系数 25 N/m，阻尼 2 kg/s。以固有角频率 5 rad/s 推，力达到 10 N 峰值时小球刚过中点。','A 1 kg mass has stiffness 25 N/m and damping 2 kg/s. At 5 rad/s the 10 N drive peaks as the mass crosses the center.','push','x'],
    ['再过 1/4 周期球才到最右边。位移滞后 90°，振幅（amplitude）是 1 m。','A quarter cycle later the mass reaches the right end. Displacement lags by 90° with amplitude 1 m.','far','phase'],
    ['力的幅值不变，角频率改到 √23 rad/s。振幅约 1.021 m 比刚才大。阻尼让位移峰稍微往低频移。','Keep the force amplitude and tune to √23 rad/s. Amplitude grows to about 1.021 m. Damping shifts the displacement peak lower.','far','amplitude',{omega:Math.sqrt(23)}],
  ]},
  equalarea:{lecture:[
    ['半径 7000 km 的圆轨道上，卫星从约 7.55 km/s 加速到 9.24 km/s。空心点仍沿原圆走。','On a 7000 km circular orbit boost from about 7.55 to 9.24 km/s. The hollow point stays on the original circle.','early','lead'],
    ['到新周期的 1/8，卫星已经转到空心点后面。离中心越远，转过同样角度要扫过的面积越大。','After an eighth of the new period it is behind the reference. Farther from the center, the same angle sweeps more area.','slice','area'],
    ['到远心点（apoapsis），半径变成 21000 km，速率约 3.08 km/s。每块扇形用时一样，面积也相同。','At apoapsis the radius is 21000 km and speed about 3.08 km/s. Each complete sector covers equal time and equal area.','far','speed'],
    ['回到近心点时，空心点已走了约 2.83 圈。起步更快，绕完新轨道却更久。','By the next periapsis the companion completed about 2.83 revolutions. The faster start led to a longer period.','return','period'],
  ]},
  turntable:{lecture:[
    ['小球以 1 m/s 向右滑，圆盘每秒逆时针转 90°。刚滑出时，两个坐标系方向一致。','The puck slides right at 1 m/s. The disk turns 90° counterclockwise per second. Both frames start aligned.','start','x'],
    ['1 s 后地面看它右移 1 m。盘上的右方向已经朝上，所以盘上看球在下方 1 m 处。','After 1 s the puck is 1 m to the right in the lab. The disk’s right axis now points up, placing the puck 1 m below center in that frame.','arc1','y'],
    ['2 s 后两边量到离中心都是 2 m。盘上要加科氏项（Coriolis term）和离心项才能算对这条弯路。','After 2 s both frames measure 2 m from the center. The rider uses Coriolis and centrifugal terms to describe the curve.','end','radius'],
  ]},
}

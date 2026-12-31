import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  gyro:{lecture:[
    ['薄盘质量 1 kg，半径 0.1 m，盘心离支点 0.2 m。轴偏离竖直 60°，沿轴自转 120 rad/s，给它恰好能保持倾角的慢进动。','A 1 kg disk of radius 0.1 m sits 0.2 m from the pivot. Tilt 60°, spin at 120 rad/s and initialize steady slow precession.','start','rate'],
    ['取 g = 9.8 m/s²。俯视图里，重力矩沿切线转动水平角动量。转过 90°，竖直分量仍约 0.42017 kg·m²/s。','Take g = 9.8 m/s². In top view the torque turns horizontal angular momentum. After 90° the vertical part is still about 0.42017 kg·m²/s.','quarter','vertical'],
    ['沿轴自转加倍，慢进动从约 3.77 降到 1.68 rad/s。这个解还得配上新的初始进动。','Double the spin. The slow rate falls from about 3.77 to 1.68 rad/s. Initialize with the new rate.','half','rate',{spin:240}],
    ['同一倾角改为 60 rad/s，低于约 81.63 的门槛。定倾角的解消失了，接下来会怎么晃还得另算。','At 60 rad/s, below about 81.63, no steady solution exists at this tilt. Nutation needs another calculation.','start','threshold',{spin:60}],
  ]},
  beam:{lecture:[
    ['把长 1 m、宽 40 mm、高 10 mm 的矩形条固定一端。杨氏模量为 200 GPa，另一端朝下压。','Clamp one end of a 1 m strip, 40 mm wide by 10 mm deep. Young’s modulus is 200 GPa. Load the free end downward.','start','moment'],
    ['压到 10 N，端部下垂 5 mm，固定端上表面受到 15 MPa 拉应力。','At 10 N the tip sags 5 mm. The upper surface at the clamp carries 15 MPa in tension.','end','shift'],
    ['把截面转 90°。高变成 4 倍、宽剩四分之一，截面二次矩变成 16 倍。再加 10 N，只垂下 0.3125 mm。','Turn it 90°. Depth quadruples and width falls to a quarter. The area moment grows 16-fold. At 10 N the tip sags only 0.3125 mm.','end','shift',{flip:1}],
    ['换成原放法，两端铰支，沿轴压到 7000 N。图示方向的临界力约 6580 N，虚线只表示屈曲形状。','Restore the original section. Pin both ends and compress axially to 7000 N. The in-plane threshold is about 6580 N. Dashes show mode shape only.','end','limit',{flip:0,axial:1,force:7000}],
  ]},
  poiseuille:{lecture:[
    ['1 m 长的圆管，压差 80 Pa，水的黏度取 1 mPa·s，密度取 1000 kg/m³。先看半径 1 mm。','Use a 1 m pipe and an 80 Pa drop. Water viscosity is 1 mPa·s and density 1000 kg/m³. Start at 1 mm radius.','start','speed'],
    ['管壁处流速为 0，管心 0.02 m/s。平均流速 0.01 m/s，乘截面积，每秒约 0.03142 mL。','Speed is zero at the wall and 0.02 m/s at the center. Multiply the mean 0.01 m/s by area to get about 0.03142 mL/s.','one','flow'],
    ['半径改为 2 mm。平均流速和截面积各变成 4 倍，1 秒流出约 0.50265 mL。','Use 2 mm radius. Mean speed and area each quadruple. About 0.50265 mL passes in one second.','one','flow',{radius:2}],
    ['换成绕圆柱的理想势流，来流 1 m/s。柱顶速度达到 2 m/s，这里允许沿表面滑动。','Switch to potential flow outside a cylinder. A 1 m/s stream reaches 2 m/s at the top. This model permits slip.','turn','coefficient',{kind:1}],
  ]},
  groupwave:{setup:['叠加两支等幅深水波，波数先取 0.8 和 1.2 rad/m。取 g = 9.8 m/s²，中心波长 λ = 2π m。两种标记从 0 出发。','Start with equal-amplitude deep-water waves at 0.8 and 1.2 rad/m. Use g = 9.8 m/s² and λ = 2π m. Both markers start at 0.'],
    ask:['载波峰走到 4λ 时，刚才那个包络峰到了哪儿？','When the carrier crest reaches 4λ, where is the original envelope peak?'],lecture:[
      ['蓝圈跟着载波相位走到 4λ。外轮廓由两支波的相位差决定，菱形只走到约 2.02041λ。','The blue ring follows carrier phase to 4λ. The envelope follows phase difference. Its diamond reaches only about 2.02041λ.','end','peak'],
      ['回看一半时间。载波相速约 3.115 m/s，包络约 1.573 m/s。离得很近的两个波数才给出接近导数的斜率。','Rewind halfway. The carrier travels at about 3.115 m/s and the envelope at 1.573 m/s. Nearby wave numbers give a slope close to the derivative.','half','u'],
      ['间距放大，波数改为 0.55 和 1.45 rad/m。包络速度升到约 1.609 m/s，中心的群速仍约 1.565 m/s。','Move to 0.55 and 1.45 rad/m. The envelope now travels at about 1.609 m/s, but group velocity at the center stays near 1.565 m/s.','end','limit',{band:45}],
    ]},
  radiation:{lecture:[
    ['真空中沿 +x 传播一列波，波长 1 m。探针放在半个波长处。电场沿 y，磁场沿 z，此刻两者同时达到负峰。','A 1 m wave travels along +x in vacuum. At half a wavelength, E along y and B along z are both at their negative peaks.','start','ey'],
    ['过四分之一周期，两个场一起过零，瞬时能流也为 0。','A quarter cycle later both fields cross zero and the instantaneous energy flux vanishes.','side','flux'],
    ['再过四分之一周期，电场到 3 V/m，磁场同时到约 10 nT。把磁场乘光速，两条曲线就对上了。','Another quarter cycle later E reaches 3 V/m as B reaches about 10 nT. Multiplying B by light speed aligns the curves.','half','b'],
    ['加上等幅、差四分之一周期的第二分量。两支箭头一起转，能流保持约 0.02389 W/m²。','Add an equal component a quarter cycle out of phase. Both arrows rotate while flux stays near 0.02389 W/m².','side','flux',{ellipticity:1}],
  ]},
}

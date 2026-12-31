import type {Example} from './cases.js'
export const examples:Record<string,Example>={
  maxwellgap:{lecture:[
    ['半径 5 cm 的圆板接上 1 kHz 交流电。导线电流此刻向下，达到 1 A。气隙中没有电荷穿过，电场却变得最快。','Drive plates of radius 5 cm at 1 kHz. The downward wire current peaks at 1 A. No charge crosses the vacuum gap, but the field changes fastest.','start','wire'],
    ['从上方看，回路半径 2.5 cm，圈住四分之一面积。只计入 0.25 A 位移电流，环上磁场约 2 µT。','From above, a 2.5 cm loop encloses one quarter of the area. Count 0.25 A of displacement current, giving about 2 µT.','start','b'],
    ['过四分之一周期，电荷达到峰值，电场变化率和磁场同时到 0。','A quarter cycle later charge peaks. The rate of field change and the magnetic field reach zero together.','quarter','charge'],
    ['另看一根短偶极天线。沿轴方向的远区辐射为 0。','Now examine a short dipole. Its far-field radiation vanishes along the axis.','start','power',{kind:1}],
    ['把探针转到侧面，平均辐射强度达到最大。','Move broadside. Average intensity reaches its maximum.','quarter','power'],
  ]},
  dielectric:{setup:['面积 100 cm²，间距 1 mm，第一轮充到 10 V 后断开电源。相对介电常数为 4 的材料将完全填满间隙。','Area 100 cm², gap 1 mm. In the first run, charge to 10 V, disconnect, then fill the gap with a dielectric of relative permittivity 4.'],
    ask:['材料插到底后，板间电压是多少？','What will the plate voltage be with the slab fully inserted?'],lecture:[
      ['自由电荷没有出口，仍约 885.42 pC。电容变为原来的 4 倍，电压从 10 V 降到 2.5 V。','Free charge has no way out and stays near 885.42 pC. Capacitance quadruples and voltage falls from 10 V to 2.5 V.','end','volts'],
      ['退回覆盖一半的位置。两侧并联，电容是原来的 2.5 倍，这时有 4 V。','Rewind to half coverage. The regions act in parallel. Capacitance is 2.5 times the original, giving 4 V.','half','volts'],
      ['换成始终接着电源再插到底。电源把电压定在 10 V，自由电荷变成原来的 4 倍。','Repeat the full insertion while connected. The source holds 10 V. Free charge quadruples.','end','charge',{fixed:0}],
    ]},
  aberration:{lecture:[
    ['空气射入半径 10 cm 的球面，红光折射率取 1.5。很靠近轴的红光在距顶点 30 cm 处交轴。','Air meets a spherical surface of radius 10 cm. With red index 1.5, near-axis red rays cross 30 cm from the vertex.','start','paraxial'],
    ['把高度升到 8 cm。红光在约 24.95 cm 处就交轴了。颜色没换，已经出现球差。','Raise the ray to 8 cm. It crosses at about 24.95 cm. Even one color shows spherical aberration.','end','redfocus'],
    ['高度不动，蓝光折射率取 1.52，交点在约 24.44 cm。两种颜色的交点差约 0.51 cm。','Keep the height. A blue index of 1.52 gives a crossing near 24.44 cm. The colors differ by about 0.51 cm.','end','difference'],
    ['再看两片焦距都是 10 cm 的薄透镜。贴着放，有效焦距为 5 cm。','Switch to two thin lenses, both with focal length 10 cm. In contact their effective focal length is 5 cm.','start','focal',{kind:1}],
    ['拉开 20 cm，第一片的后焦点正好是第二片的前焦点，出射光又平行了。','Separate them by 20 cm. Their adjacent focal points coincide, so the outgoing rays are parallel again.','end','back'],
  ]},
  inversionlight:{lecture:[
    ['泵浦开到阈值的 2 倍，从没有反转、腔内相对光强 0.02 开始。光子寿命为反转寿命 τ 的五分之一。','Pump at twice threshold from zero inversion and intensity 0.02. Photon lifetime is one fifth of the inversion lifetime τ.','start','light'],
    ['约 0.695τ，反转量第一次到 1。之前损耗更大，光强一直在降。此刻净增长率才到 0。','At about 0.695τ inversion first reaches 1. The field has been losing intensity. Only now does net growth reach zero.','threshold','rate'],
    ['光放大后会消耗反转量。约 3.26τ，反转量回落到 1 附近，光强却冲到约 1.727。','Amplification consumes inversion. Near 3.26τ inversion returns near 1 as intensity peaks at about 1.727.','peak','light'],
    ['把泵浦改成阈值的 0.8 倍。10τ 后反转量仍为正，光强却已接近 0。','Lower the pump to 0.8 of threshold. At 10τ inversion is positive but intensity is nearly zero.','end','d',{pump:.8}],
  ]},
  hologram:{lecture:[
    ['全息片上 128 格都记录参考波和三个方向的物光。全片还原时，24、32、40 附近各有一座峰。','Each of 128 cells records a reference and three object directions. The full plate gives peaks near 24, 32 and 40 cycles per plate.','start','peak'],
    ['遮掉右半边。三个方向还在，单个方向的峰宽变成 2 倍，中峰强度只剩四分之一。','Cover the right half. All three directions remain. Each separate peak doubles in width, and center intensity falls to one quarter.','end','peak'],
    ['只留 8 格，单个方向到首个零点就要偏移 16 格频率，已经超过相邻峰间距。','Keep 8 samples. A single component needs a 16-bin offset to reach its first null, larger than the separation.','end','width',{samples:8}],
    ['换看光纤。芯和包层的折射率是 1.50 和 1.48，空气中的接收半角约 14.13°。从 10° 射入，满足全反射。','For a fiber with core 1.50 and cladding 1.48 the air acceptance half-angle is about 14.13°. A 10° input gives total reflection.','end','accept',{kind:1}],
    ['入射角增到 25°，第一处碰壁就有光进入包层。图中只跟踪漏出去的那一支。','At 25° some light enters the cladding at the first wall. Follow just the transmitted branch.','end','refract',{launch:25}],
  ]},
}

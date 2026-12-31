// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/observe.ts.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { emission } from "../../../core/model/lecture/physics/extra.js";
import { buoyancyAt, heatAt, phaseAt } from "../../../core/model/lecture/physics/fluids.js";
import { projectileAt, pulleyAt } from "../../../core/model/lecture/physics/mechanics.js";
import { decimal, measured } from "../../../core/model/lecture/physics/registry.js";
import type { Metric, Params } from "../../../core/model/lecture/physics/types.js";
import { knotPhase } from "../../../core/model/lecture/physics/waves.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
/** 学生动了哪一处，就对照眼前的图说一件事。播放时不用跳动的瞬时读数抢视线。 */
export function observation(name: string, p: Params, t: number, metrics: Metric[], running: boolean, zh: boolean): string {
    const one = (cn: string, en: string) => zh ? cn : en;
    const value = (i: number): string => {
        const m = metrics[i]!;
        return measured(m);
    };
    switch (name) {
        case 'wave': {
            if (running)
                return one(`波峰每 ${value(1)} 前进 ${value(0)}。看红结下方的刻度。`, `Each crest advances ${value(0)} in ${value(1)}. Watch the mark under the knot.`);
            const { mark, crestAt } = knotPhase(p, t);
            const x = decimal(crestAt);
            if (mark === 0)
                return one('红绳结和波峰都在 2 m 处。再过 ¼ 周期呢？', 'The knot and the crest are both at 2 m. Where will each be after ¼ cycle?');
            if (mark === 1)
                return one(`波峰到了 ${x} m。绳结回到虚线上，仍对着 2 m。`, `The crest is at ${x} m. The knot crosses the dashed line at 2 m.`);
            if (mark === 2)
                return one(`波峰到了 ${x} m。绳结到了波谷，仍对着 2 m。`, `The crest is at ${x} m. The knot is at the trough, still over 2 m.`);
            return one(`绳结的竖直位移是 ${value(2)}，它还在 2 m 处。`, `The knot’s vertical displacement is ${value(2)}. Its horizontal position is still 2 m.`);
        }
        case 'buoyancy': {
            if ((p.centre ?? -10) > -5 && p.density! <= p.fluid!)
                return one('物块没完全浸入时，蓝色斜线越多，浮力越大。完全浸入后再往下压呢？', 'Until full immersion, more striped volume means more buoyancy. What changes below that point?');
            if (p.density === p.fluid)
                return one('两者密度相同。松手后两支箭头一直等长，物块留在原处。', 'Equal densities. The arrows stay the same length and the block stays put.');
            if (running)
                return p.density! > p.fluid!
                    ? one('完全浸没时浮力仍小于重力。触底时再找一支向上的箭头。', 'Weight exceeds buoyancy even under water. Look for a new force at the bottom.')
                    : one('物块露出液面时，蓝色斜线覆盖的部分和浮力一起减小。', 'As the block emerges, the striped volume and the buoyant force decrease together.');
            const s = buoyancyAt(p, t);
            if (s.resting)
                return one('浮力托不住物块。网架补上了向上的支持力。', 'Buoyancy is too small. The grate supplies the remaining upward force.');
            if (s.settled)
                return one('停稳时，两支箭头一样长。调大物块密度，看它会沉下去多少。', 'At rest the arrows match. Increase the block density. How much must be submerged?');
            if (s.ratio === 1)
                return one('物块还全浸在液体里。看浮力和重力哪支箭头更长。', 'The whole block is submerged. Which is longer, buoyancy or weight?');
            return one('物块还没停稳。露出液面的部分越多，浮力越小。', 'It is still settling. The more it emerges, the smaller the buoyant force.');
        }
        case 'pressure': return running
            ? one('看探头到液面的竖直距离。停在不同深度，比一比表压。', 'Watch the vertical depth. Compare the gauge readings at two stops.')
            : one(`深度 ${value(0)}，表压 ${value(1)}。加上大气压就是 ${value(2)}。`, `At ${value(0)}, the gauge reads ${value(1)}. Adding atmospheric pressure gives ${value(2)}.`);
        case 'heat': {
            if (p.hot === p.cold)
                return one('两边一开始同温，没有热量净传递。', 'Both sides start at the same temperature. No net heat flows.');
            const temp = decimal(heatAt(p, 0).equilibrium);
            return one(`热水 ${p.mass} g，冷水 200 g。两边的水温都趋近 ${temp} °C。`, `With ${p.mass} g of hot water and 200 g of cold water, both approach ${temp} °C.`);
        }
        case 'phase': {
            const { stage, ice, liquid } = phaseAt(p, t);
            if (running)
                return one('看两段水平线。温度没升高时，杯里的冰或液态水正在减少。', 'On each plateau, the amount of ice or liquid decreases at a steady temperature.');
            if (stage === 'melting')
                return one(`现在是 0 °C。还剩 ${decimal(ice)} g 冰，已经化成了 ${decimal(liquid)} g 水。`, `At 0 °C, ${decimal(ice)} g of ice remain and ${decimal(liquid)} g have melted.`);
            return one(`吸热 ${value(2)}，此时温度为 ${value(0)}。`, `After absorbing ${value(2)}, the sample is at ${value(0)}.`);
        }
        case 'gas': return one(`体积 ${value(1)} 时压强为 ${value(0)}。温度不变，再把体积调大看看。`, `At ${value(1)} the pressure is ${value(0)}. Change the volume at fixed temperature.`);
        case 'force': return metrics[0]!.value === 0
            ? one('水平合力是 0，箱子从静止开始，会一直停在原处。', 'The net horizontal force is zero, so the box stays at rest.')
            : one(`向右的合力为 ${value(0)}，加速度是 ${value(1)}。`, `A net force of ${value(0)} to the right gives ${value(1)} of acceleration.`);
        case 'motion': return running ? one('速度在横轴下方时，小车向左开。', 'Below the time axis the cart moves left.')
            : one(`小车走了 ${value(2)}，相对起点的位移是 ${value(0)}。`, `The cart travelled ${value(2)}. Its displacement is ${value(0)}.`);
        case 'projectile': {
            const { vx, peak, flight, vy } = projectileAt(p, t);
            if (flight === 0)
                return one('球已经在地面上了。试试调高起点，或向上抛。', 'It starts on the ground. Raise the launch point or throw upwards.');
            if (t < flight)
                return !vx
                    ? one('小球沿竖直线运动。留意相同时间内走过的距离。', 'The path is vertical. Compare distances over equal times.')
                    : vy > 0 ? one('小球还在上升。蓝箭头长度不变，向上的红箭头越来越短。', 'Still rising. The blue arrow stays the same length while the upward red arrow shrinks.')
                        : one('每两个点之间用时相同。看水平方向的间隔怎么变。', 'Each pair of dots spans the same time. Compare the horizontal gaps.');
            return one(`最高处离地 ${decimal(peak)} m，水平速度为 ${decimal(vx)} m/s。`, `At the peak, height is ${decimal(peak)} m and horizontal velocity is ${decimal(vx)} m/s.`);
        }
        case 'incline': return metrics[0]!.value === 0
            ? one('静摩擦力正好抵住重力沿斜面向下的分量。', 'Static friction balances the downhill component of weight.')
            : one(`木块沿坡加速，加速度 ${value(0)}，摩擦力 ${value(1)}。`, `Downhill acceleration is ${value(0)}. Friction is ${value(1)} up the ramp.`);
        case 'spring': return running
            ? one(`来回一次要 ${value(2)}。看它经过 0 时能量去了哪里。`, `One cycle takes ${value(2)}. Where is the energy as the block crosses zero?`)
            : one(`位移 ${value(0)}，回复力 ${value(1)}。向右取正。`, `Displacement is ${value(0)}, force is ${value(1)}. Right is positive.`);
        case 'pendulum': return one(`从 ${p.angle}° 松手，摆长 ${p.length} m。来回一次要 ${value(2)}。`, `Released at ${p.angle}° on a ${p.length} m string, one full swing takes ${value(2)}.`);
        case 'collision': return one(`碰撞前后，总动量都是 ${value(2)}。比较两车各自的速度。`, `Total momentum stays at ${value(2)}. Compare the carts’ individual velocities.`);
        case 'lever': {
            const l = p.left! * p.arm!, r = p.right! * 2, even = Math.abs(l - r) < 1e-8;
            const ratio = `${p.left} × ${p.arm} ${even ? '=' : l > r ? '>' : '<'} ${p.right} × 2`;
            return one(`${ratio}，${even ? '力矩抵消。' : l > r ? '左端下沉。' : '右端下沉。'}`, `${ratio}. ${even ? 'The torques balance.' : l > r ? 'The left side falls.' : 'The right side falls.'}`);
        }
        case 'pulley': {
            const { tension } = pulleyAt(p, t);
            return one(`绳子两端的张力都是 ${decimal(tension)} N。把它和两边各自的重力比一比。`, `The tension is ${decimal(tension)} N at both ends. Compare it with each weight.`);
        }
        case 'circular': return one(`速率保持 ${value(0)}。看速度箭头和半径之间的直角。`, `Speed stays at ${value(0)}. The velocity arrow stays perpendicular to the radius.`);
        case 'orbit': return one(`轨道半径是 ${6371 + p.height!} km。卫星以 ${value(0)} 绕一圈要 ${value(2)}。`, `At radius ${6371 + p.height!} km, one orbit at ${value(0)} takes ${value(2)}.`);
        case 'sound': return one(`频率 ${p.frequency} Hz，相邻两处最密的地方相距约 ${decimal(343 / p.frequency!, 3)} m。`, `At ${p.frequency} Hz the compressions are about ${decimal(343 / p.frequency!, 3)} m apart.`);
        case 'interference': return p.phase === 180 && p.a === p.b
            ? one('两列波振幅相同、相位相反，合位移处处为 0。', 'Equal amplitudes and opposite phases cancel at every point.')
            : one(`相位差 ${p.phase}°，合振幅是 ${value(0)}。`, `At a phase offset of ${p.phase}°, the resultant amplitude is ${value(0)}.`);
        case 'lens': return p.distance === p.focal
            ? one('物体在焦点上。出射光线平行，不会在有限远处相交。', 'At the focus the outgoing rays are parallel. There is no finite image.')
            : p.distance! < p.focal! ? one('出射光的反向延长线相交，得到正立的虚像。', 'The backward extensions meet at an upright virtual image.')
                : one(`旗杆顶端发出的光在透镜另一侧相交，像距 ${value(0)}。`, `Rays from the tip meet on the other side, ${value(0)} from the lens.`);
        case 'field': {
            const where = one(`相距 ${p.radius} m，场强大小为 ${value(0)}。`, `At ${p.radius} m the field strength is ${value(0)}. `);
            if (!p.source || !p.probe)
                return where + one('试探电荷受到的电场力为 0。', 'The test charge feels no force.');
            return where + (p.probe < 0 ? one('q 为负，受力方向与电场方向相反。', 'Negative q feels a force opposite to the field.')
                : one('q 为正，受力方向与电场方向相同。', 'Positive q feels a force along the field.'));
        }
        case 'magnetic': return !p.field ? one('磁场为 0，质子沿初速度方向做匀速直线运动。', 'With no magnetic field the proton moves straight at constant speed.')
            : one(`质子起初向上，随后向${p.field > 0 ? '右' : '左'}偏。反转磁场再看。`, p.field > 0 ? 'The proton initially bends right. Reverse the field.' : 'The proton initially bends left. Reverse the field.');
        case 'induction': return !p.field || !p.frequency
            ? one('磁通量不再变化，感应电流为 0。', 'Constant magnetic flux induces no current.')
            : running ? one('在磁通量曲线最陡的地方，感应电动势的绝对值最大。', 'The steepest parts of the flux curve give the largest emf magnitude.')
                : one(`磁通量 ${value(0)}，此刻感应电动势为 ${value(1)}。`, `At this instant flux is ${value(0)} and emf is ${value(1)}.`);
        case 'photoelectric': return emission(p).energy < 0
            ? one(`每个光子只有 ${value(0)}，不到逸出功 ${p.work} eV。增加通量也不够。`, `${value(0)} per photon is below the work function of ${p.work} eV. More photons will not help.`)
            : one(`每个光子的能量够了。逸出电子的最大动能是 ${value(2)}。`, `Each photon has enough energy. Maximum kinetic energy is ${value(2)}.`);
        default: return '';
    }
}
/** 自己试的第一步。先告诉人手能碰哪里，动过以后换成按当前条件算出的观察。 */
export function handleHint(name: string, p: Params, zh: boolean): string {
    const one = (cn: string, en: string) => zh ? cn : en;
    switch (name) {
        case 'wave': return one('上下拖红绳结，留意它正对着哪条刻度。', 'Move the knot up and down. Which mark stays below it?');
        case 'buoyancy': return one('把物块拖进液体，松开手。换个深度再试。', 'Drag the block into the liquid and let go. Try a different depth.');
        case 'pressure': return one('把探头往下拖 1 m，表压会增加多少？', 'Lower the probe by 1 m. How much does the gauge reading rise?');
        case 'heat': return one('上下拖温度计旁的蓝色三角，改变初温。', 'Drag the blue tabs beside the thermometers to set the starting temperatures.');
        case 'phase': return one('拖动曲线上的点，在水平段停一下。', 'Move the dot along the curve and pause on a plateau.');
        case 'gas': return one('拖动活塞，看压强怎么变。', 'Move the piston and watch the pressure.');
        case 'force': return one('左右拖蓝色推力箭头的尖端，观察摩擦力。', 'Drag the tip of the blue push arrow and watch the friction force.');
        case 'motion': return one('沿速度图拖动圆点，看看小车往哪边走。', 'Slide the dot along the velocity graph and watch which way the cart moves.');
        case 'projectile': return p.speed === 0
            ? one('上下拖小球，回看下落过程。', 'Drag the ball up or down to retrace the fall.')
            : one('拖动发射方向的箭头，换个角度再抛。', 'Drag the launch arrow to try another angle.');
        case 'incline': return one('拖动斜面高的一端，改变坡度。', 'Drag the upper end of the ramp to change its angle.');
        case 'spring': return one('把木块拉到 0 的一侧再松手。', 'Drag the block to either side of zero and release it.');
        case 'pendulum': return one('把摆球拉向一侧再松手。', 'Pull the bob to one side and release it.');
        case 'collision': return one('碰前拖左车，碰后拖右车，回看接触的一刻。', 'Drag the left cart before impact or the right cart afterwards.');
        case 'lever': return one('把左边的砝码往支点移。', 'Move the left weight closer to the pivot.');
        case 'pulley': return one('改变一端的质量，看两边的受力。', 'Change one mass and compare the forces.');
        case 'circular': return one('沿圆周拖动小球，留意速度箭头。', 'Move the ball around the circle. Watch its velocity arrow.');
        case 'orbit': return one('沿轨道拖动卫星，看看引力指向哪里。', 'Drag the satellite along its orbit. Which way does gravity point?');
        case 'sound': return one('左右拖动红点，看密部从哪里经过。', 'Drag the red dot sideways to track a compression.');
        case 'interference': return one('左右拖第 2 列波，观察合波的振幅。', 'Drag wave 2 sideways and watch the amplitude of the sum.');
        case 'lens': return one('拖动小旗，分别停在焦点 F 的两侧。', 'Move the flag to either side of the focus F.');
        case 'field': return one('左右拖试探电荷，比较不同距离处的场强。', 'Drag the test charge and compare the field at different distances.');
        case 'magnetic': return one('改变磁场方向，再看质子的轨迹。', 'Reverse the field and compare the proton’s path.');
        case 'induction': return one('左右拖动曲线上的点，比较磁通量和电动势。', 'Scrub the curves to compare flux and emf.');
        case 'photoelectric': return one('拖动逸出功的标记，看看电子何时飞出。', 'Drag the work function marker and see when electrons emerge.');
        default: return '';
    }
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */
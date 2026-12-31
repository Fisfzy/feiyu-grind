// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/focus.ts.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { quantities } from "../../../core/model/lecture/physics/guide.js";
import { modelOf,studies } from "../../../core/model/lecture/physics/registry.js";
import type { PhysicsAction } from "../../../core/model/lecture/types.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
const preferred: Record<string, number> = { pressure: 1, orbit: 2, pendulum: 1, magnetic: 2, wave: 2, lever: 2, pulley: 2, force: 2, photoelectric: 2, induction: 1, circular: 1, field: 1 };
/** 优先采用导师明确指定的量。没有 focus 的老讲稿按本句选，不从后文借读数。 */
export function focusOf(action: PhysicsAction, said: string): string | undefined {
    if (action.focus)
        return action.focus;
    const keys = quantities[action.model] ?? modelOf(action.model)?.focuses;
    if (keys && !['buoyancy', 'projectile', 'spring'].includes(action.model)) {
        const spec = modelOf(action.model)!;
        const p = Object.fromEntries(spec.controls.map(c => [c.key, c.initial]));
        const i = spec.sample(p, 0, true).metrics.findIndex(m => said.includes(m.label) || said.toLowerCase().includes(m.en.toLowerCase()));
        return keys[i] ?? keys[preferred[action.model] ?? 0];
    }
    switch (action.model) {
        case 'buoyancy':
            if (/平衡|托住|浮稳|(?:浮力|重力).{0,10}(相等|等于|一样|抵消)|balanc|equal|at rest/i.test(said))
                return 'balance';
            if (/支持力|support/i.test(said))
                return 'support';
            if (/排开|排液|体积|displac|[Vv]olume/.test(said))
                return 'displaced';
            if (/重力|物重|weight/i.test(said) && !/浮力|buoyan/i.test(said))
                return 'weight';
            if (/中心|位置|centre|center|position/i.test(said))
                return 'depth';
            return 'lift';
        case 'projectile':
            if (/竖直速度|竖直分|纵向速度|最高点|vertical (?:speed|velocity)|apex|vᵧ/i.test(said) || action.at === 'apex')
                return 'vy';
            if (/水平速度|水平分|horizontal (?:speed|velocity)|vₓ/i.test(said))
                return 'vx';
            if (/高度|多高|自由落体|height|free fall/i.test(said))
                return 'y';
            return 'x';
        case 'spring':
            if (/动能|kinetic/i.test(said))
                return 'kinetic';
            if (/势能|potential/i.test(said))
                return 'potential';
            if (/速度|快慢|速率|多快|speed|velocity/i.test(said))
                return 'v';
            if (/回复力|弹力|合力|force/i.test(said))
                return 'force';
            return 'x';
    }
}
export function markPrompt(model: string, zh: boolean, timed: boolean, fast = false) {
    const q = studies[model]?.forecast;
    if (q && studies[model]?.directMark)
        return zh ? { label: q.label, hint: `在图上标出${q.label}。` } : { label: q.en, hint: `Mark your prediction on the picture. ${q.en}.` };
    if (q)
        return zh ? { label: q.label, hint: `在尺上标出你猜的${q.label}。` }
            : { label: q.en, hint: `Mark your prediction on the scale. ${q.en}.` };
    if (fast)
        return zh ? { label: '速率最大的位置', hint: '把虚线框拖到你认为木块跑得最快的地方。' }
            : { label: 'Position of maximum speed', hint: 'Mark where the block moves fastest.' };
    switch (model) {
        case 'buoyancy': return zh
            ? { label: timed ? '5 秒后物块中心的位置' : '稳定后物块中心的位置', hint: '上下拖虚线框，把中心对准你猜的位置。' }
            : { label: timed ? 'Block centre after 5 seconds' : 'Block centre at rest', hint: 'Drag the outline up or down. Mark the centre of the block.' };
        case 'projectile': return zh
            ? { label: '小球的落点', hint: '点一下尺子，或把小旗拖到你猜的落点。' }
            : { label: 'Landing position', hint: 'Tap the ruler or drag the flag to where the ball will land.' };
        default: return zh
            ? { label: '木块第一次掉头的位置', hint: '左右拖虚线框，标出第一次掉头的位置。' }
            : { label: 'First turning point', hint: 'Drag the outline to where the block first turns around.' };
    }
}
/** 暂收讲义时仍把这道题的给定条件留在图旁。 */
export function givens(name: string, p: Record<string, number>, zh: boolean, timed: boolean): string {
    const spec = modelOf(name);
    if (spec && studies[name]?.forecast)
        return spec.controls.map(c => `${zh ? c.label : c.en} ${p[c.key]} ${c.unit}`.trim()).join(' · ')
            + (name === 'heat' ? zh ? ' · 冷水 200 g' : ' · Cold water 200 g' : '')
            + (name === 'collision' ? zh ? ' · 乙车静止' : ' · B at rest' : '');
    if (name === 'buoyancy') {
        const conditions = zh
            ? `物块高 10 cm，密度 ${p.density} kg/m³。${p.fluid === 1000 ? '水' : '液体'}的密度是 ${p.fluid} kg/m³。`
            : `Block height 10 cm, density ${p.density} kg/m³. Liquid density ${p.fluid} kg/m³.`;
        const given = conditions + (zh ? `松手时中心高度 ${p.centre ?? -10} cm，液面为 0。` : ` Centre ${p.centre ?? -10} cm at release, surface = 0.`);
        return timed ? given + (zh ? `g = ${p.gravity} N/kg，计入液体阻力。` : ` g = ${p.gravity} N/kg. Includes drag.`) : given;
    }
    if (name === 'spring')
        return zh
            ? `从右边 ${p.amplitude} m 处静止松手，水平面没有摩擦。`
            : `Released from rest ${p.amplitude} m to the right on a frictionless track.`;
    return zh
        ? `初速 ${p.speed} m/s，仰角 ${p.angle}°，起点高 ${p.height} m。g = ${p.gravity} m/s²，忽略空气阻力。`
        : `${p.speed} m/s at ${p.angle}° from ${p.height} m. g = ${p.gravity} m/s². No air drag.`;
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */
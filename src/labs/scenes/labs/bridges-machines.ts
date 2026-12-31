// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bridges-machines.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {release} from "../../../core/model/lecture/labs/bridges-delivery.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,faint,Guide,ink,muted,paper,type SceneProps,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export {Arm} from "./c94-reach.js";
const num = (n: number) => digits(n, 6);
const signed = (n: number) => (n > 0 ? '+' : '') + num(n);
export function Canary({ p, t, zh, compact, counterpart: q }: SceneProps) {
    const { w, h } = space(compact), a = release(p, t), site = p.plan === 2;
    const delta = p.candidate! - p.baseline!, other = q ? q.candidate! - q.baseline! : 0;
    const lo = Math.min(0, delta, other), hi = Math.max(.1, delta, other, p.gate!, q?.gate ?? 0);
    const l = w * .268, r = w * .578, X = (v: number) => l + (r - l) * (v - lo) / (hi - lo);
    const gate = X(p.gate!), start = compact ? 138 : 113, rowH = compact ? 61 : 46;
    const trigger = a.rows.findIndex(row => row.rollback);
    const chosen = trigger >= 0 ? trigger : a.rows.findLastIndex(row => row.live);
    const row = a.rows[chosen], subject = site ? zh ? '全站' : 'Site' : zh ? '新版' : 'New';
    const check = !a.step ? (zh ? '构建后先测试' : 'Build first, then test') :
        !a.ci ? (zh ? '测试失败，停止发布' : 'Tests failed · no rollout') :
            !row ? (zh ? '测试通过，准备分流' : 'Tests passed · ready for traffic') :
                !row.share ? (zh ? '这一窗没有新版样本' : 'No new traffic this window') :
                    (zh ? '第 ' + (chosen + 1) + ' 窗\u3000' : 'Window ' + (chosen + 1) + '\u3000') + subject + ' ' + signed(row.diff) + (row.rollback ? ' > ' : ' ≤ ') + p.gate + ' pp';
    const state = !a.failed ? a.extra < 0 ? (zh ? '预计错误变化 ' : 'Error change ') : (zh ? '预计多错 ' : 'Expected extra ') : a.latest?.rollback && a.step !== 5 ?
        (zh ? '下一窗撤回\u3000多错 ' : 'Rollback next · extra ') : (zh ? '已撤回\u3000仍多错 ' : 'Rolled back · extra ');
    const share = w * .164, left = w * .061, labels = compact ? 100 : 85, small = compact ? 17.5 : 16;
    return _jsxs("g", { children: [_jsx(Options, { "x": 2, "w": w - 4, "y": 22, "control": "plan", "selected": p.plan!, "items": zh ? ['分批看新版', '一次全放', '分批看全站'] : ['Canary check', 'Full rollout', 'Site check'] }), _jsx(Label, { "x": w * .32, "y": compact ? 62 : 55, "width": w * .622, "size": 17, "text": (zh ? '旧版 ' : 'Old ') + p.baseline + '% → ' + (zh ? '新版 ' : 'new ') + p.candidate + '%', "id": "rates" }), _jsx(Label, { "x": w * .813, "y": compact ? 62 : 55, "width": w * .362, "size": small, "tone": warm, "text": (zh ? '增幅上限 ' : 'Gate +') + p.gate + ' pp', "id": "gate" }), _jsx(Label, { "x": w * .132, "y": labels, "width": w * .234, "size": small, "text": zh ? '给新版' : 'To new', "tone": muted }), [zh ? '新版' : 'New', zh ? '全站' : 'Site'].map((v, j) => {
                const x = l + (r - l) * (j ? .81 : .26), on = site === !!j, c = j ? teal : blue;
                return _jsxs("g", { "key": j, children: [_jsx("circle", { "cx": x - 26, "cy": labels - 5, "r": 4, "fill": on ? c : paper, "stroke": c, "strokeWidth": 1.8 }), _jsx(Label, { "x": x, "y": labels, "width": w * .11, "size": small, "text": v, "tone": c, "strong": on })] });
            }), _jsx(Label, { "x": w * .72, "y": labels, "width": w * .223, "size": small, "text": zh ? '全站错误率' : 'Site rate', "tone": muted }), _jsx(Label, { "x": w * .909, "y": labels, "width": w * .17, "size": small, "text": zh ? '多错' : 'Extra', "tone": muted }), _jsx(Guide, { "x": X(0), "y": start - rowH * .43, "u": X(0), "v": start + 2.43 * rowH, "color": muted, "dash": false }), _jsx(Guide, { "x": gate, "y": start - rowH * .43, "u": gate, "v": start + 2.43 * rowH, "color": warm, "width": 2 }), a.rows.map((v, i) => {
                const y = start + i * rowH, caption = (zh ? '第 ' + (i + 1) + ' 窗' : 'Window ' + (i + 1));
                return _jsxs("g", { "key": i, ...spot('release' + i, caption + (v.live ? '\u3000' + num(v.share) + '%' : '')), children: [v.live && i === chosen && _jsx("rect", { "x": 4, "width": w - 8, "y": y - rowH * .438, "height": .876 * rowH, "rx": 5, "fill": v.rollback ? warm : blue, "fillOpacity": .072 }), _jsx(Tag, { "x": w * .028, "y": y + 6, "size": small, "color": v.rollback ? warm : muted, children: i + 1 }), _jsx("rect", { "x": left, "y": y - 12, "width": share, "height": 24, "fill": v.live ? faint : 'none', "stroke": faint, "strokeDasharray": v.live ? undefined : '4 3' }), v.live && _jsxs("g", { children: [_jsx("rect", { "x": left, "y": y - 12, "width": share * v.share / 100, "height": 24, "fill": blue, "fillOpacity": .55 }), _jsx(Label, { "x": left + share / 2, "y": y + 6, "width": share, "text": num(v.share) + '%', "size": small, "strong": true }), _jsx(Label, { "x": w * .72, "y": y + 6, "width": w * .198, "text": num(v.mixed) + '%', "size": 17, "id": 'rate' + i }), _jsx(Label, { "x": w * .909, "y": y + 6, "width": w * .17, "text": digits(v.affected, 5), "tone": v.rollback ? warm : ink, "size": 17, "id": 'plus' + i })] }), [delta, v.mixed - p.baseline!].map((diff, j) => {
                            const cy = y + (j ? 1 : -1) * (compact ? 10 : 8), active = site === !!j, c = j ? teal : blue;
                            return _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": l, "u": r, "y": cy, "v": cy, "color": faint, "dash": false }), v.live && (j === 1 || v.share > 0) && _jsxs("g", { ...spot((j ? 'site' : 'new') + i, signed(diff) + ' pp'), children: [_jsx(Guide, { "x": X(0), "u": X(diff), "y": cy, "v": cy, "color": c, "width": active ? 3 : 1.6, "dash": !active }), _jsx("circle", { "cx": X(diff), "cy": cy, "r": active ? 5.5 : 4, "stroke": c, "strokeWidth": 1.8, "fill": active ? c : paper })] })] });
                        }), _jsx(Tap, { "x": w / 2, "y": y, "w": w - 8, "h": rowH - 2, "label": caption, "control": "time", "value": 2 + i })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 56, "width": w - 14, "text": check, "size": 17, "tone": a.failed || !a.ci && a.step ? warm : teal, "strong": true, "id": "status" }), _jsx(Label, { "x": w / 2, "y": h - 17, "width": w - 14, "text": state + num(a.extra), "size": 19, "strong": true, "tone": a.extra > 0 ? warm : blue, "id": "extra" })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */
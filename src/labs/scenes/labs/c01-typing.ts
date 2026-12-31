// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-typing.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { lambdaFilm,lambdaSteps,substitution,typeFilm,varianceCheck } from "../../../core/model/lecture/labs/compiler-types.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap,line,navy,Pointer } from "./c01-ink.js";
import { blue,Guide,ink,MathLine,muted,type SceneProps,spot,Tag,teal,warm } from "./paper.js";
import { space } from "./plot-paper.js";
import { Label,mix,Options,ramp,Tap } from "./step-paper.js";
/** 外层的绑定线画在下面，内层的画在上面。换名只影响内层线的两个端点。 */
export function Capture({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { now: a, i, f } = lambdaFilm.at(p, t), s = substitution(p);
    const outer = w * .333, inner = w * .50, hole = w * .647, bound = w * .761, argument = w * .925;
    const spacing = compact ? 65 : 49, center = compact ? 181 : 145, Y = (k: number) => center + (k - i * .5) * spacing;
    const error = s.captured && i >= 2, renamed = i > 0 && s.protect;
    const names = zh ? ['原式', renamed ? '换名' : '检查', '代入', '试用 w', '结果'] :
        ['Term', renamed ? 'Rename' : 'Check', 'Apply', 'Test w', 'Result'];
    const rule = error ? (zh ? '照抄有误，原来的 y 被 λy 捕获' : 'Literal error · λy captured the free y') :
        i === 0 ? (zh ? '括号外的 ' + s.arg + ' 是自由的' : 'Outside the parentheses, ' + s.arg + ' is free') :
            i === 1 && s.protect ? (zh ? '两处绑定的 y 同时换成 z，外面的 y 不动' : 'Rename both bound y’s to z · keep the free y') :
                i === 1 && s.clash ? (zh ? '仍然同名，照抄会出错' : 'Name clash · literal substitution will fail') :
                    i === 1 ? (zh ? '没有同名冲突，可以代入' : 'No name clash · substitute directly') :
                        (zh ? '原参数 ' + a.free + ' 仍然自由' : 'The original ' + a.free + ' is still free');
    const title = (zh ? '内层 ' : 'Inner ') + 'λ' + s.inner + (renamed ? ' → λ' + s.name : '');
    const argLabel = (zh ? '外来参数 ' : 'Argument ') + s.arg;
    function binder(x: number, y: number, u: number, above: boolean, tone: string) {
        const start = y + (above ? -15 : 15), arc = start + (above ? -5 : 5);
        return _jsxs("g", { children: [_jsx("path", { "d": `M${x} ${start}V${arc}H${u}V${start}`, "stroke": tone, "strokeWidth": 2, "strokeDasharray": above ? undefined : '4 3', "fill": "none", "strokeLinejoin": "round" }), _jsx("circle", { "cx": u, "cy": start, "r": 3.1, "fill": tone })] });
    }
    function row(term: string, j: number) {
        const y = Y(j), last = j === 4, initial = j < 2, test = j === 3, incoming = initial || test;
        const name = j ? s.name : s.inner, caught = !initial && s.captured;
        const text = last ? s.final[0]! : initial ? 'x' : s.arg;
        const focus = j === i, tone = caught ? warm : blue;
        const label = names[j]!;
        return _jsxs("g", { "key": j, ...spot('term' + j, term), children: [_jsx(Label, { "x": w * .105, "y": y + 6, "width": w * .201, "text": label, "size": 17, "tone": focus ? tone : muted, "strong": focus }), incoming && _jsxs("g", { children: [_jsx(Tag, { "x": initial ? outer - 34 : inner - 34, "y": y + 7, "size": 22, "color": ink, children: "(" }), _jsx(Tag, { "x": w * .834, "y": y + 7, "size": 22, "color": ink, children: ")" }), _jsx(Keycap, { "x": argument, "y": y, "w": 34, "h": 27, "size": 19, "value": test ? 'w' : s.arg, "id": 'arg' + j, "word": test ? (zh ? '试用 w' : 'Test w') : argLabel, "tone": test ? teal : blue, "kind": test ? 'tint' : 'solid' })] }), initial && _jsxs("g", { children: [_jsx(MathLine, { "x": outer, "y": y, "w": 46, "h": 30, "size": 18, "math": "\\lambda x." }), binder(outer, y, hole, false, muted)] }), !last && _jsxs("g", { children: [_jsx(MathLine, { "x": inner, "y": y, "w": 46, "h": 30, "size": 18, "math": '\\lambda ' + name + '.' }), binder(inner, y, bound, true, teal), caught && _jsx("path", { "d": `M${inner} ${y - 20}H${hole}V${y - 15}`, "fill": "none", "stroke": warm, "strokeWidth": 2.8 }), caught && _jsx("circle", { "cx": hole, "cy": y - 15, "r": 3.3, "fill": warm }), _jsx(Tap, { "x": inner, "y": y, "w": 51, "h": 39, "control": "inner", "at": "keep", "value": 1 - p.inner!, "label": zh ? '切换原式的内层名字' : 'Switch the original inner binder' })] }), _jsx(Keycap, { "x": hole, "y": y, "w": 34, "h": 27, "size": 19, "value": text, "id": 'hole' + j, "word": (initial ? zh ? '待替换 ' : 'Replace ' : caught ? zh ? '捕获后 ' : 'Captured · ' : zh ? '自由变量 ' : 'Free ') + text, "tone": initial ? muted : tone, "kind": initial ? 'ghost' : caught ? 'solid' : last ? 'gold' : 'solid' }), _jsx(Keycap, { "x": bound, "y": y, "w": 34, "h": 27, "size": 19, "value": last ? 'w' : name, "id": 'bound' + j, "word": (last ? 'w' : 'λ' + name + (zh ? ' 绑定 ' : ' binds ') + name), "tone": teal, "kind": last ? 'solid' : 'tint' })] });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .25, "y": 21, "text": title, "width": w * .47, "size": 17, "strong": true, "tone": teal, "id": "inner" }), _jsx(Tap, { "x": w * .25, "y": 17, "w": w * .43, "h": 32, "control": "inner", "value": 1 - p.inner!, "label": title, "at": "keep" }), _jsx(Label, { "x": w * .75, "y": 21, "text": argLabel, "width": w * .47, "size": 17, "strong": true, "tone": error ? warm : blue, "id": "argument" }), i >= 2 && _jsx(Pointer, { "x": argument - 13, "y": Y(1) + 13, "u": hole + 16, "v": Y(1) + 11, "cx": bound, "cy": Y(1) + 34, "head": 6, "tone": error ? warm : blue }), i >= 4 && [hole, bound].map((x, j) => _jsx(Pointer, { "key": j, "x": x, "y": Y(3) + 15, "u": x, "v": Y(4) - 15, "tone": j ? teal : error ? warm : blue, "head": 6 })), i === 4 && _jsx(Pointer, { "x": argument, "y": Y(3) + 15, "u": bound + 18, "v": Y(4), "cx": argument, "cy": Y(4), "tone": teal, "head": 6 }), i === 1 && f > 0 && _jsx("circle", { "cx": mix(argument, hole, ramp(f)), "cy": Y(1) + 17 + 7 * ramp(f), "r": 4, "fill": blue }), lambdaSteps(p).slice(0, i + 1).map(({ term }, j) => row(term, j)), _jsx(Label, { "x": w / 2, "y": h - 44, "width": w - 12, "text": rule, "tone": error || i === 1 && s.captured ? warm : navy, "size": 17, "strong": true, "id": "free" }), _jsx(Options, { "x": 5, "y": h - 17, "w": w * .53, "items": zh ? ['照抄', '避开捕获'] : ['Literal', 'Safe'], "control": "safe", "selected": p.safe! }), _jsx(Options, { "x": w * .575, "y": h - 17, "w": w * .41, "items": ['y', 'v', 'x'], "control": "arg", "selected": p.arg! })] });
}
/** 读写约束与本次调用分别判断。两种写入共用模型，只更换候选值。 */
export function Variance({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { i } = typeFilm.at(p, t), a = varianceCheck(p);
    const store = w * .146, view = w * .854, center = w * .5, span = w * .27;
    const top = compact ? 62 : 49, mid = compact ? 112 : 90, caption = compact ? 193 : 153;
    const verdict = a.safe ? (zh ? '接口安全，每种允许的操作都可行' : 'Safe view · every allowed operation works') :
        !a.readOK ? (zh ? '读不安全，可能把 Dog 当成 Cat' : 'Unsafe read · a Dog could be read as Cat') :
            (zh ? '写不安全，接口仍允许写 Dog' : 'Unsafe write · the view still allows Dog');
    const trial = i >= 4 && a.write;
    function test(dog: number) {
        const z = varianceCheck({ ...p, dog }), on = dog === p.dog;
        const y = caption + (compact ? 32 : 26) + dog * (compact ? 44 : 36), tone = z.fits ? teal : warm;
        const arrow = (x: number, u: number, dest: boolean) => (_jsx(Pointer, { "x": x - span * .5 - 4, "y": y, "u": u + span * .5 + 4, "v": y, "tone": dest ? teal : warm, "width": on ? 3 : 1.8, "head": 7 }));
        const rejected = zh ? '拦下 ×' : 'Block ×', accept = zh ? '放行 ✓' : 'Allow ✓';
        const result = !z.admits ? '—' : z.fits ? (zh ? '写入 ✓' : 'Store ✓') : (zh ? '拒绝 ×' : 'Reject ×');
        return _jsxs("g", { "key": dog, children: [arrow(view, center, z.admits), z.admits && arrow(center, store, z.fits), _jsx(Keycap, { "x": view, "y": y, "w": span, "h": 29, "size": 17, "value": z.candidate, "id": 'try' + dog, "kind": on ? 'gold' : 'plain', "word": 'a[0] ← ' + z.candidate }), _jsx(Keycap, { "x": center, "y": y, "w": span, "h": 29, "size": 16, "value": z.admits ? accept : rejected, "id": 'view' + dog, "kind": on ? 'solid' : 'tint', "tone": z.admits ? teal : warm }), _jsx(Keycap, { "x": store, "y": y, "w": span, "h": 29, "size": 16, "value": result, "id": 'write' + dog, "kind": !z.admits ? 'ghost' : on ? 'solid' : 'tint', "tone": tone }), _jsx(Tap, { "x": view, "y": y, "w": span, "h": 35, "label": 'a[0] ← ' + z.candidate, "control": "dog", "value": dog, "at": "keep" })] });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": center, "y": 22, "width": w - 10, "text": i ? 'T = ' + a.store + '   ·   a[0] : ' + a.store :
                    'a : T[]   ←   ' + a.store + '[]', "strong": true, "tone": blue, "id": "inference" }), [store, view].map((x, j) => {
                const title = j ? zh ? '接口' : 'View' : zh ? '实际数组' : 'Store';
                const name = (j ? a.view : a.store) + '[]', control = j ? 'view' : 'actual';
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": top, "width": span, "text": title, "tone": muted, "size": 16 }), _jsx(Keycap, { "x": x, "y": mid, "w": span, "h": compact ? 55 : 44, "size": 18, "value": name, "tone": j ? teal : blue, "kind": "tint", "word": title + ' ' + name, "id": 'type' + j }), _jsx(Tap, { "x": x, "y": mid, "w": span, "h": 50, "control": control, "value": 1 - p[control]!, "at": "keep", "label": (zh ? '切换' : 'Switch ') + title + ' ' + name })] });
            }), [a.read, a.write].map((allowed, j) => {
                const good = j ? a.writeOK : a.readOK, check = i >= 2 + j;
                const s = j ? a.view : a.store, d = j ? a.store : a.view;
                const txt = allowed ? (j ? zh ? '写 ' : 'Write ' : zh ? '读 ' : 'Read ') + s + ' <: ' + d + (check ? good ? ' ✓' : ' ×' : ' ?') :
                    j ? zh ? '不允许写' : 'No writes' : zh ? '不允许读' : 'No reads';
                const y = mid + (j ? 1 : -1) * (compact ? 18 : 14), lo = store + span * .5 + 4, hi = view - span * .5 - 4;
                const tone = !allowed || !check ? muted : good ? teal : warm;
                return _jsxs("g", { "key": j, children: [allowed ? _jsx(Pointer, { "x": j ? hi : lo, "u": j ? lo : hi, "y": y, "v": y, "tone": tone, "dash": !check, "width": 2.5 }) : _jsx(Guide, { "x": lo, "y": y, "u": hi, "v": y, "color": line }), _jsx(Label, { "x": center, "y": y + (j ? 23 : -10), "text": txt, "width": w * .426, "tone": tone, "size": 16, "id": 'check' + j, "strong": check })] });
            }), trial ? _jsxs("g", { children: [[store, center, view].map((x, j) => _jsx(Label, { "key": j, "x": x, "y": caption, "width": span, "text": (zh ? ['实际数组', '接口', '试写'] : ['Store', 'View', 'Test value'])[j]!, "size": 16, "tone": muted })), [0, 1].map(test)] }) : _jsxs("g", { children: [_jsx(Keycap, { "x": w * .27, "y": caption + 35, "w": w * .22, "value": "Cat", "kind": "tint", "tone": blue, "id": "cat" }), _jsx(Keycap, { "x": w * .73, "y": caption + 35, "w": w * .22, "value": "Dog", "kind": "tint", "tone": blue, "id": "dog" }), [.27, .73].map(x => _jsx(Pointer, { "key": x, "x": w * x, "y": caption + 14, "u": center + (x < .5 ? -1 : 1) * w * .142, "v": caption + 2, "tone": teal, "head": 6 })), _jsx(Keycap, { "x": center, "y": caption, "w": w * .27, "h": 31, "value": "Animal", "kind": "solid", "tone": teal, "id": "animal", "size": 17 })] }), i === 5 && _jsx(Label, { "x": center, "y": h - 46, "width": w - 10, "text": verdict, "tone": a.safe ? teal : warm, "size": 17, "strong": true, "id": "answer" }), i < 5 && !a.write && _jsx(Label, { "x": center, "y": h - 46, "width": w - 12, "text": zh ? '只读接口不接受写入' : 'A read-only view has no write operation', "size": 16, "tone": navy }), _jsx(Options, { "x": 6, "y": h - 17, "w": w * .57, "items": zh ? ['只读', '只写', '读写'] : ['Read', 'Write', 'Both'], "control": "mode", "selected": p.mode! }), _jsx(Options, { "x": w * .65, "y": h - 17, "w": w * .34, "items": ['Cat', 'Dog'], "control": "dog", "selected": p.dog! })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */
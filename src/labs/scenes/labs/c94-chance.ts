// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c94-chance.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Guide,muted,Pin,PlaceOnAxis,type SceneProps,seq,spot,Tag,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
// 同一根 0–100% 尺上保留学生的空心圈。待猜时连圈问信息也不写入答案。
export function Chance({ compact, percent, word, id = 'correct', mine = 'my' }: Pick<SceneProps, 'compact'> & {
    percent: number;
    word: string;
    id?: string;
    mine?: string;
}) {
    const m = useMark(), { w, h } = space(compact), y = h - 40, X = (n: number) => 32 + (w - 64) * n / 100;
    return _jsxs("g", { children: [_jsx(Guide, { "x": X(0), "y": y, "u": X(100), "v": y, "dash": false }), seq(5).map(i => _jsxs("g", { "key": i, children: [_jsx("path", { "d": 'M' + X(25 * i) + ' ' + (y - 4) + 'v8', "stroke": muted }), _jsxs(Tag, { "x": X(25 * i), "y": y + 29, "size": 16, "color": muted, children: [25 * i, "%"] })] })), m?.value !== undefined && _jsx("g", { "data-mark": "", children: _jsx(Pin, { "x": X(m.value), "y": y, "r": 12, "outline": true, "id": mine, "word": m.describe(m.value), "color": warm }) }), !waitingForMark(m) && _jsx("circle", { "data-answer": "", "cx": X(percent), "cy": y, "r": 6, "fill": blue, ...spot(id, word) }), _jsx(PlaceOnAxis, { "x": 13, "y": y - 21, "width": w - 26, "height": 57, "zero": X(0), "unit": (w - 64) / 100 })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */
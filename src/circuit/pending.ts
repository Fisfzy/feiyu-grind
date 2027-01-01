import type { Action, Segment, Step } from '@/core/model/lecture/types';
import type { Item } from '@/whiteboard/fold';
import type { PlayerView } from '@/whiteboard/playing';

export interface CircuitContext {
  item: Extract<Item, { kind: 'schematic' }>;
  view: Pick<PlayerView, 'beats' | 'active'>;
}

// Older recordings have a single action per beat. New ones can also carry a diagram and an accent.
type BoardStep = Step & { beside?: Action; accent?: Action };
function stepActions({ beside, do: main, accent }: BoardStep): Action[] {
  return [beside, main, accent].filter((action): action is Action => action !== undefined);
}

export function derivedTrace({ view, item }: CircuitContext): string | undefined {
  const line: BoardStep | undefined = view.beats[view.active]?.step;
  const accent = line?.accent;
  return line?.do?.type === 'derive' && accent?.type === 'rewire' && accent.target === item.action.id
    ? accent.trace : undefined;
}

/** A regular end-of-part question needs the same concealment as a guess.
 * Do not expose a live solution through the bulbs, accessible text or edit UI. */
function pending(segment:Segment|undefined) {
  if(!segment||segment.reply!==undefined)return false
  const ask=segment.steps.at(-1)?.do
  if(ask?.type!=='ask')return false
  const q=ask.question
  // Only a direct request to read an already displayed measurement is exempt.
  const marked=/(?:图上|表上|图中|表中|屏上|已经?|当前).{0,5}(?:标出|标明|标注|显示|给出)|\b(?:read|report)\b.{0,22}\b(?:marked|shown|displayed)\b/i.test(q)
  if(marked&&!/改|换|假|如果|闭合|断开|合闸|分闸|合上|接入|取下|之后|开关|重新|算|推|预测|比较|\b(?:if|after|change|switch|predict|calculate)\b/i.test(q)&&
      /读(?!数)|照着|照抄|\b(?:read|report)\b/i.test(q))return false
  return /电流|电压|电位|压降|功率|等效电阻|总电阻|电表|读数|示数|亮暗|亮度|更亮|最亮|更暗|发光|哪.*亮|哪.*灭|怎么接|接法|接错|回路|串联|并联/.test(q)||
    /(?:灯|L\d+|谁).{0,12}[亮暗灭]|(?:多少|几|更?多|更?少|[0-9])\s*(?:[微毫千]?安|[毫千]?伏|[毫千]?瓦|[千兆]?欧|[μmk]?[VAW]\b|Ω)/i.test(q)||
    /\b(?:current|voltage|power|resistance|brightness|brighter|lights? up|(?:L\d+|bulb|lamp) (?:light|lit|brighter|dimmer)|(?:volt|am)?meters?|wiring|will light|dimmer|glows?|(?:milli|micro|kilo)?(?:volts?|amp(?:ere)?s?|watts?|ohms?))\b/i.test(q)
}

export function pendingCircuit({item, view}: CircuitContext) {
  // foldBoard copies a recalled drawing with beat -1. Its inherited moves
  // can be older than the question, but its board key belongs to the new part.
  const id=item.at.split(':')[0]
  const first=item.beat<0?view.beats.findIndex(b=>b.segment.id===id):item.beat
  const owner=view.beats[first]?.segment
  if((!item.action.guess||item.beat<0)&&pending(owner))return true
  const active=view.beats[view.active]?.segment
  if(!active||active===owner||!pending(active))return false
  // A scroll back to the same unmodified circuit must not reveal the answer.
  // Keep other drawings and earlier, deliberately different conditions visible.
  let shared=false
  for(const step of active.steps)for(const a of stepActions(step)){
    if((a.type!=='show'&&a.type!=='rewire')||a.target!==item.action.id)continue
    if(a.type==='rewire'&&(a.change||a.circuit))return false
    shared=true
  }
  if(!shared)return false
  const { frame } = active as Segment & { frame?: { segmentId: string; step: number } }
  const end=frame?view.beats.findIndex(b=>b.segment.id===frame.segmentId&&b.index===frame.step):view.active
  const drawn=Math.max(first,item.moves.at(-1)?.beat??-1)
  if(drawn<0||drawn>end)return false
  // A newer lesson may have replaced this id's wiring before the hand went up.
  return !view.beats.slice(drawn+1,end+1).some(b=>(b.segment.kind==='lesson'||b.segment.correction)&&
    stepActions(b.step).some(a=>a.type==='rewire'&&a.target===item.action.id&&(a.change||a.circuit)))
}

/** 按学习者选的那一家去合成与取音色列表；HTTP 请求统一通过 `Net` 桥接到 `VoiceTransport`。 */
import type { OpenAiTtsEndpoint, OpenAiTtsVoice } from '../../model/tts-types';
import type { VoiceKind, VoiceRow } from '../../model/voices/kind';
import { kindOf } from '../../model/voices/kinds';
import { ABROAD } from './abroad';
import { CN } from './cn';
import { HOME } from './home';
import { voicesOf } from './lists';
import { openAiCall } from './openai';
import { ownCall } from './own';
import type { Ask, Call, Net, NetSource, SoundClip } from './run';
import { listen, listenAll, netFrom, VoiceFault } from './run';

export type Speaker = (ask: Ask, net: Net) => Call | Promise<Call | SoundClip>;

const SPEAKERS: Readonly<Record<string, Speaker>> = { ...CN, ...ABROAD, ...HOME, own: ownCall };

type Service = Pick<OpenAiTtsEndpoint, 'kind' | 'baseUrl' | 'apiKey' | 'extra' | 'model' | 'responseFormat'>;

function asked(service: Service, text: string, voice = '', model = ''): { readonly kind: VoiceKind; readonly ask: Ask } {
  const kind = kindOf(service.kind);
  if (!kind) throw new VoiceFault(undefined, `unknown voice service: ${service.kind}`);
  const starts = Object.fromEntries(
    (kind.fields ?? []).flatMap(({ id, start }) => (start === undefined ? [] : [[id, start]])),
  );
  const extra = {
    ...starts,
    ...Object.fromEntries(Object.entries(service.extra ?? {}).filter(([, value]) => value.trim())),
  };
  return {
    kind,
    ask: {
      text,
      voice,
      model: model || service.model,
      format: service.responseFormat,
      base: service.baseUrl.trim().replace(/\/+$/, ''),
      key: service.apiKey ?? '',
      extra,
      now: new Date(),
    },
  };
}

export async function say(
  service: Service,
  voice: Pick<OpenAiTtsVoice, 'voice' | 'model'>,
  text: string,
  net: NetSource,
): Promise<SoundClip> {
  const { kind, ask } = asked(service, text, voice.voice, voice.model);
  const speaker = SPEAKERS[kind.id] ?? openAiCall;
  const resolved = netFrom(net);
  return listenAll(text, kind.most, async (part) => {
    const got = await speaker({ ...ask, text: part, now: new Date() }, resolved);
    return 'audio' in got ? got : listen(got, resolved);
  });
}

/** 这家有哪些声音。`like` 是学习者那种话的一句，会说它的排前面。 */
export function voicesFrom(service: Service, like: string, net: NetSource): Promise<VoiceRow[]> {
  const { kind, ask } = asked(service, like);
  return voicesOf(kind.id, ask, netFrom(net));
}

export { breeze, breezeHome } from './breeze';
export * from './lists';
export { bearer, openAiBody, openAiCall, openAiSpeechUrl } from './openai';
export * from './own';
export * from './run';
export * from './sign';
export { talk } from './socket';
export * from './sound';
export * from './tongue';

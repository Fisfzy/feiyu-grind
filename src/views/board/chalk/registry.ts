import { domains } from '@/core/model/lecture/chalk/names';
import type { ChalkDomain, ChalkViewProps } from '@/core/model/lecture/chalk/types';
import type { ComponentType } from '@/views/board/native';

import { View as algebra } from './algebra';
import { View as catalyst } from './catalyst';
import { View as chance } from './chance';
import { View as circuit } from './circuit';
import { View as exchange } from './exchange';
import { View as flow } from './flow';
import { View as graph } from './graph';
import { View as incline } from './incline';
import { View as kit } from './kit';
import { View as linear } from './linear';
import { View as linkage } from './linkage';
import { View as linked } from './linked';
import { View as math } from './math';
import { View as matter } from './matter';
import { View as motion } from './motion';
import { View as phasor } from './phasor';
import { View as quantum } from './quantum';
import { View as rig } from './rig';
import { View as sightline } from './sightline';
import { View as signal } from './signal';
import { View as solid } from './solid';
import { View as wave } from './wave';

export const renderers: Record<ChalkDomain | 'kit', ComponentType<ChalkViewProps>> = {
  kit,
  motion,
  sightline,
  linear,
  catalyst,
  incline,
  wave,
  chance,
  rig,
  phasor,
  linked,
  algebra,
  exchange,
  flow,
  linkage,
  quantum,
  matter,
  signal,
  solid,
  graph,
  math,
  circuit,
};

export const hasKitEngine = domains.some(domain => String(domain) === 'kit');

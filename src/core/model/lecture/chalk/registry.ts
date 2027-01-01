import { conflict as algebraConflict,engine as algebra } from './algebra'
import { conflict as catalystConflict,engine as catalyst } from './catalyst'
import { conflict as chanceConflict,engine as chance } from './chance'
import { conflict as circuitConflict,engine as circuit } from './circuit'
import { conflict as exchangeConflict,engine as exchange } from './exchange'
import { conflict as flowConflict,engine as flow } from './flow'
import { conflict as graphConflict,engine as graph } from './graph'
import { conflict as inclineConflict,engine as incline } from './incline'
import { engine as kit } from './kit'
import { conflict as linearConflict,engine as linear } from './linear'
import { conflict as linkageConflict,engine as linkage } from './linkage'
import { engine as linked } from './linked'
import { conflict as mathConflict,engine as math } from './math'
import { conflict as matterConflict,engine as matter } from './matter'
import { engine as motion } from './motion'
import { conflict as phasorConflict,engine as phasor } from './phasor'
import { conflict as quantumConflict,engine as quantum } from './quantum'
import { conflict as rigConflict,engine as rig } from './rig'
import { conflict as sightlineConflict,engine as sightline } from './sightline'
import { conflict as signalConflict,engine as signal } from './signal'
import { conflict as solidConflict,engine as solid } from './solid'
import type { ChalkDomain, Engine } from './types'
import { conflict as waveConflict,engine as wave } from './wave'

export const engines:readonly Engine[] = [
  kit,
  motion,
  {...linear,conflict:linearConflict},
  {...sightline,conflict:sightlineConflict},
  {...catalyst,conflict:catalystConflict},
  {...incline,conflict:inclineConflict},
  {...wave,conflict:waveConflict},
  {...chance,conflict:chanceConflict},
  {...rig,conflict:rigConflict},
  {...phasor,conflict:phasorConflict},
  linked,
  {...algebra,conflict:algebraConflict},
  {...exchange,conflict:exchangeConflict},
  {...flow,conflict:flowConflict},
  {...linkage,conflict:linkageConflict},
  {...quantum,conflict:quantumConflict},
  {...matter,conflict:matterConflict},
  {...signal,conflict:signalConflict},
  {...solid,conflict:solidConflict},
  {...graph,conflict:graphConflict},
  {...math,conflict:mathConflict},
  {...circuit,conflict:circuitConflict},
]
export const engineOf = (domain:ChalkDomain):Engine|undefined => engines.find(engine=>engine.domain===domain)

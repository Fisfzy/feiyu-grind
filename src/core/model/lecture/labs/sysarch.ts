import type {Collection} from './definitions.js'
import {bypass} from './sysarch-bypass.js'
import {clock} from './sysarch-clock.js'
import {bus} from './sysarch-iic.js'
import {priority} from './sysarch-lock.js'
import {train} from './sysarch-packets.js'

export const models:Collection={bypassmux:bypass,prioritylock:priority,clockpage:clock,packettrain:train,iicwrite:bus}

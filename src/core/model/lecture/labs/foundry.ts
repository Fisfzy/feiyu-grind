import type { Collection } from './definitions.js'
import { chipvia,lithography } from './foundry-process.js'
import { clockslack,wirelag } from './foundry-time.js'

export const models:Collection = {lithography,chipvia,wirelag,clockslack}

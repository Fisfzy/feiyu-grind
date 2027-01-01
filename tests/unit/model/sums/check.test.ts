import { describe, expect, it } from 'vitest';

import { wrongSums } from '@/core/model/sums/check';

describe('arithmetic and alternate notation', () => {
  it.each(['128 = 10000000', '101.1 = 5.5', '2 + 2 = 100', '[1000] = 40', '.127 + 1 = .128', '.128 - 1 = .127'])('allows %s', tex => {
    expect(wrongSums(tex)).toEqual([]);
  });

  it.each(['128 = 10000001', '2 + 2 = 5', '.127 + 1 = .129', '0.127 + 1 = 0.128'])('still flags %s', tex => {
    expect(wrongSums(tex)).toHaveLength(1);
  });
});

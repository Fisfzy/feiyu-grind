import { describe, expect, it } from 'vitest'

import { findSnippet, lineUnits } from '@/core/model/lecture/ink'
import { full, scripts, unmarked } from '@/core/model/lecture/unmarked'

describe('Unmarked math and spoken lines', () => {
  it('normalizes Unicode scripts for display and selection', () => {
    expect(full('₀ᵢ⁻¹')).toBe('0i-1')
    expect(scripts('xᵢ⁻¹')).toBe('x_{i}^{-1}')
    const units = lineUnits('1. $\\sqrt{b^{2}-4ac}$')
    expect(units[0]).toMatchObject({ kind: 'char', ch: '1' })
    expect(findSnippet(units, '√(b²−4ac)')).not.toBeNull()
  })

  it('lowers numbered Greek letters and leaves marked expressions and code intact', () => {
    expect(unmarked('μ0 是真空磁导率，β1 是斜率')).toBe('$μ_{0}$ 是真空磁导率，$β_{1}$ 是斜率')
    expect(unmarked('式子 $x_i$ 和 `x=2`')).toBe('式子 $x_i$ 和 `x=2`')
  })

  it('recognizes a full equation without marking a loop counter or a chemical reaction as math', () => {
    expect(unmarked('由 B=μ0I/(2πr) 得')).toBe('由 $B=μ_{0}I/(2πr)$ 得')
    expect(unmarked('i=i+1，C+O2=CO2')).toBe('i=i+1，C+O2=CO2')
  })
})

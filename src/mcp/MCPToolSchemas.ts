import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { ZodType } from 'zod';
import { z } from 'zod';

import type { TeachingToolRegistry, TeachingToolVisibilityContext } from '@/core/tools/base/TeachingToolRegistry';

export const TEACHING_MCP_SERVER_NAME = 'obsidsh-teaching';
export const TEACHING_MCP_SERVER_VERSION = '0.1.0';

export type MCPToolDescriptor = Pick<Tool, 'name' | 'description' | 'inputSchema'> & {
  readonly _meta?: Readonly<Record<string, unknown>>;
};

const ALWAYS_LOAD_META = { 'anthropic/alwaysLoad': true } as const;

/** Full Zod constraints are preserved (min/max/enum/pattern), unlike DSH's legacy toSpec projection. */
export function zodToMcpInputSchema(schema: ZodType): MCPToolDescriptor['inputSchema'] {
  const json = z.toJSONSchema(schema, { io: 'input' }) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...json, type: 'object' };
  delete out.$schema;
  if (out.properties && typeof out.properties === 'object' && !Array.isArray(out.properties)) {
    const properties = { ...(out.properties as Record<string, unknown>) };
    if ('courseId' in properties) {
      delete properties.courseId;
      out.properties = properties;
      if (Array.isArray(out.required)) {
        out.required = (out.required as string[]).filter((key) => key !== 'courseId');
      }
    }
  }
  return out as MCPToolDescriptor['inputSchema'];
}

export function toMCPToolDescriptor(entry: {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: ZodType;
}): MCPToolDescriptor {
  return {
    name: entry.name,
    description: entry.description,
    inputSchema: zodToMcpInputSchema(entry.inputSchema),
    _meta: ALWAYS_LOAD_META,
  };
}

export function listVisibleMCPTools(
  registry: TeachingToolRegistry,
  visibility: TeachingToolVisibilityContext,
): MCPToolDescriptor[] {
  return registry.list(visibility).map(toMCPToolDescriptor);
}

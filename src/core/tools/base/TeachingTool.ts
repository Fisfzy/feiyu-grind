import type { TeachingTool } from '@/contracts/tools';

export type {
  McpToolCallResult,
  TeachingTool,
  TeachingToolContext,
  TeachingToolExecutionResult,
  ToolContentBlock,
  ToolContentOutput,
  ToolImageContent,
  ToolTextContent,
} from '@/contracts/tools';
export {
  executeTeachingTool,
  executeToolToMcp,
  implicitContentBlocks,
  isToolContentOutput,
  toMcpCallToolResult,
  unwrapToolInput,
} from '@/contracts/tools';

export function defineTeachingTool<I, O>(tool: TeachingTool<I, O>): TeachingTool<I, O> {
  return tool;
}

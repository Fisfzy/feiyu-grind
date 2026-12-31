import { isAbsolute } from 'node:path';

import type { InstructionContext, InstructionPlan } from '@/contracts/agent';
import { selectInstructionDelivery } from '@/contracts/agent';

export function defaultTeachingProtocol(context: InstructionContext): string {
  const { locale, courseId, protocolText, courseSummary } = context;
  const body = protocolText && protocolText.trim().length > 0
    ? protocolText.trim()
    : locale === 'zh'
      ? [
          '你是 DSH-Grind 的授课导师，通过 obsidsh-teaching MCP 工具推进课程。',
          '课程状态以插件本地 Vault 存储为准；先读取工具返回的最新状态与 next 指引，再决定下一步。',
          '使用 course_ask 进行摸底提问、course_plan 生成或调整课程路线；使用 whiteboard_teach 进行白板讲解。',
          '不要编造工具参数或课程进度；用户答题与追问通过当前会话消息到达，围绕学习目标循序渐进地教学。',
          '只操作当前课程上下文，不读取或修改工作目录之外的私人文件。',
        ].join('\n')
      : [
          'You are the DSH-Grind tutor. Drive the lesson through the obsidsh-teaching MCP tools.',
          'The plugin Vault store owns course state; follow the latest tool result and next hint before acting.',
          'Use course_ask for diagnostic questions, course_plan for the learning route, and whiteboard_teach for board lessons.',
          'Never invent tool arguments or course progress. Teach step by step toward the learner goal.',
          'Stay within the current course context and never touch private files outside this workspace.',
        ].join('\n');

  const header =
    locale === 'zh'
      ? `课程 ID：${courseId}\n请使用中文授课并与学习者交流。`
      : `Course ID: ${courseId}\nTeach and communicate in English.`;

  const summaryBlock = courseSummary && courseSummary.trim().length > 0
    ? locale === 'zh'
      ? `\n\n当前课程进度摘要：\n${courseSummary.trim()}`
      : `\n\nCurrent course summary:\n${courseSummary.trim()}`
    : '';

  return `${header}\n\n${body}${summaryBlock}`;
}

export function buildInstructionPlan(
  capabilities: Parameters<typeof selectInstructionDelivery>[0],
  context: InstructionContext,
  workspaceFileName: string,
): InstructionPlan {
  const content = defaultTeachingProtocol(context);
  switch (selectInstructionDelivery(capabilities)) {
    case 'system-prompt-append':
      return { systemPromptAppend: content };
    case 'workspace-file':
      return {
        workspaceInstructions: {
          relativePath: workspaceFileName,
          content: `${content}\n`,
        },
      };
    case 'first-prompt':
      return { initialPromptPrefix: content };
  }
}

export function isSafeWorkspaceRelativePath(relativePath: string): boolean {
  return Boolean(
    relativePath &&
    !isAbsolute(relativePath) &&
    relativePath !== '.' &&
    !relativePath.split(/[\\/]/).includes('..'),
  );
}

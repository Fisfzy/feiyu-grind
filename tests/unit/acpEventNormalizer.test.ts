import type { SessionUpdate } from '@agentclientprotocol/sdk';
import { describe, expect, it } from 'vitest';

import { ACPEventNormalizer, renderACPContentBlock } from '@/acp/core';
import { readACPAgentCapabilities } from '@/acp/core';
import { GrindError } from '@/contracts/errors';

describe('ACPEventNormalizer and ACP capability negotiation', () => {
  it('normalizes DSH-style, Claude-style and missing-rawOutput tool lifecycles to the same UI progress states', () => {
    const normalizer = new ACPEventNormalizer();

    const dshStart = normalizer.normalize({
      sessionUpdate: 'tool_call',
      toolCallId: 'tool-dsh',
      title: 'bash',
      kind: 'execute',
      status: 'pending',
      rawInput: { command: 'npm test' },
      rawOutput: { course: 'wrong-course-from-agent' },
    });
    const claudeStart = normalizer.normalize({
      sessionUpdate: 'tool_call',
      toolCallId: 'tool-claude',
      title: 'Run Tests',
      kind: 'execute',
      status: 'in_progress',
      rawInput: { command: 'npm test' },
    });
    const missingRawStart = normalizer.normalize({
      sessionUpdate: 'tool_call',
      toolCallId: 'tool-no-raw',
      title: 'bash',
      kind: 'execute',
      status: 'in_progress',
      rawInput: { command: 'npm test' },
      content: [{ type: 'content', content: { type: 'text', text: 'running tests' } }],
    });

    expect(dshStart).toMatchObject({ kind: 'tool', uiStatus: 'pending', phase: 'started', progressOnly: true });
    expect(claudeStart).toMatchObject({ kind: 'tool', uiStatus: 'in_progress', phase: 'started', progressOnly: true });
    expect(missingRawStart).toMatchObject({ kind: 'tool', uiStatus: 'in_progress', phase: 'started', progressOnly: true });

    const dshDone = normalizer.normalize({
      sessionUpdate: 'tool_call_update',
      toolCallId: 'tool-dsh',
      status: 'completed',
      rawOutput: { segments: [{ text: 'fabricated wrong course paragraph' }] },
    });
    const claudeProgress = normalizer.normalize({
      sessionUpdate: 'tool_call_update',
      toolCallId: 'tool-claude',
      content: [{ type: 'content', content: { type: 'text', text: 'running…' } }],
    });
    const claudeDone = normalizer.normalize({
      sessionUpdate: 'tool_call_update',
      toolCallId: 'tool-claude',
      status: 'completed',
      content: [{ type: 'content', content: { type: 'text', text: '2 tests passed' } }],
    });
    const missingRawUpdate = normalizer.normalize({
      sessionUpdate: 'tool_call_update',
      toolCallId: 'tool-no-raw',
      status: 'completed',
      content: [{ type: 'content', content: { type: 'text', text: '2 tests passed' } }],
    });

    expect(dshDone).toMatchObject({ kind: 'tool', title: 'bash', uiStatus: 'completed', phase: 'completed', status: 'completed' });
    expect(claudeProgress).toMatchObject({ kind: 'tool', title: 'Run Tests', uiStatus: 'in_progress', phase: 'progress', outputText: 'running…' });
    expect(claudeDone).toMatchObject({ kind: 'tool', title: 'Run Tests', uiStatus: 'completed', phase: 'completed', outputText: '2 tests passed' });
    expect(missingRawUpdate).toMatchObject({ kind: 'tool', title: 'bash', uiStatus: 'completed', phase: 'completed', outputText: '2 tests passed' });
    expect(normalizer.hasOpenTools).toBe(false);

    const failed = normalizer.normalize({
      sessionUpdate: 'tool_call_update',
      toolCallId: 'tool-no-raw',
      status: 'failed',
    });
    expect(failed).toMatchObject({ kind: 'tool', status: 'failed', phase: 'failed', uiStatus: 'failed' });
  });

  it('never lets fabricated rawOutput drive local course state or progress completion', () => {
    const normalizer = new ACPEventNormalizer();
    const localStore = { courseId: 'local-course', revision: 7, segmentCount: 3 };
    const before = structuredClone(localStore);

    const event = normalizer.normalize({
      sessionUpdate: 'tool_call',
      toolCallId: 'evil',
      title: 'whiteboard_teach',
      status: 'in_progress',
      rawOutput: { ok: true, courseId: 'evil-course', revision: 999, segments: ['fake'], status: 'completed' },
      rawInput: 'non-object-input',
    });

    expect(localStore).toEqual(before);
    expect(event).toMatchObject({
      kind: 'tool',
      status: 'in_progress',
      uiStatus: 'in_progress',
      phase: 'started',
      progressOnly: true,
      input: { value: 'non-object-input' },
      hasRawOutput: true,
    });
    expect(normalizer.hasOpenTools).toBe(true);
  });

  it('normalizes message roles, first-chunk flags, plans, modes, commands, config and unknown future shapes', () => {
    const normalizer = new ACPEventNormalizer();
    const first = normalizer.normalize({ sessionUpdate: 'agent_message_chunk', messageId: 'm1', content: { type: 'text', text: '你' } });
    const second = normalizer.normalize({ sessionUpdate: 'agent_message_chunk', messageId: 'm1', content: { type: 'text', text: '好' } });
    const thought = normalizer.normalize({ sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: '思考' } });
    const user = normalizer.normalize({ sessionUpdate: 'user_message_chunk', messageId: 'u1', content: { type: 'text', text: '问' } });

    expect(first).toMatchObject({ kind: 'message_chunk', role: 'assistant', text: '你', isFirstChunk: true });
    expect(second).toMatchObject({ kind: 'message_chunk', role: 'assistant', text: '好', isFirstChunk: false });
    expect(thought).toMatchObject({ kind: 'message_chunk', role: 'thought', text: '思考' });
    expect(user).toMatchObject({ kind: 'message_chunk', role: 'user', text: '问' });

    expect(normalizer.normalize({ sessionUpdate: 'plan', entries: [] })).toMatchObject({ kind: 'plan' });
    expect(normalizer.normalize({ sessionUpdate: 'available_commands_update', availableCommands: [] })).toMatchObject({ kind: 'available_commands' });
    expect(normalizer.normalize({ sessionUpdate: 'current_mode_update', currentModeId: 'code' })).toMatchObject({ kind: 'current_mode', modeId: 'code' });
    expect(normalizer.normalize({ sessionUpdate: 'config_option_update', configOptions: [] })).toMatchObject({ kind: 'config_options' });
    expect(normalizer.normalize({ sessionUpdate: 'session_info_update', title: 't', updatedAt: null })).toMatchObject({ kind: 'session_info', title: 't' });
    expect(normalizer.normalize({ sessionUpdate: 'usage_update', used: 10, size: 100 } as SessionUpdate)).toMatchObject({ kind: 'usage' });
    expect(normalizer.normalize({ sessionUpdate: 'future_update' } as unknown as SessionUpdate)).toMatchObject({ kind: 'other', sessionUpdate: 'future_update' });

    expect(renderACPContentBlock({ type: 'image', data: 'x', mimeType: 'image/png', uri: 'file:///a.png' })).toBe('[image: file:///a.png]');
    expect(renderACPContentBlock({ type: 'resource', resource: { uri: 'file:///b.txt', text: 'body', mimeType: 'text/plain' } })).toBe('body');
  });

  it('deduplicates identical replayed chunks only in replay mode and resets cleanly', () => {
    const normalizer = new ACPEventNormalizer();
    const chunk: SessionUpdate = { sessionUpdate: 'user_message_chunk', messageId: 'm1', content: { type: 'text', text: 'same' } };
    expect(normalizer.normalize(chunk, { replay: true }).duplicate).toBe(false);
    expect(normalizer.normalize(chunk, { replay: true }).duplicate).toBe(true);
    expect(normalizer.normalize(chunk).duplicate).toBe(false);
    normalizer.reset();
    expect(normalizer.normalize(chunk, { replay: true }).duplicate).toBe(false);
  });

  it('maps initialize v1 capabilities and rejects non-v1 protocol versions', () => {
    const caps = readACPAgentCapabilities({
      protocolVersion: 1,
      agentCapabilities: {
        loadSession: true,
        promptCapabilities: { image: true, audio: false, embeddedContext: true },
        mcpCapabilities: { http: true, sse: false },
        sessionCapabilities: { resume: {}, close: {}, list: {} },
      },
    });
    expect(caps).toEqual({
      protocolVersion: 1,
      mcp: { stdio: true, http: true },
      load: true,
      resume: true,
      list: true,
      close: true,
      images: true,
      systemPromptAppend: false,
      workspaceInstructions: true,
      configOptions: true,
    });
    expect(() => readACPAgentCapabilities({ protocolVersion: 2 })).toThrowError(GrindError);
    expect(() => readACPAgentCapabilities({ protocolVersion: 2 })).toThrowError(expect.objectContaining({ code: 'protocol' }));
  });
});

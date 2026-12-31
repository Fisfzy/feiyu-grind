import { spawn } from 'node:child_process';
import { writeFileSync, writeSync } from 'node:fs';
import { Readable, Writable } from 'node:stream';
import { methods, ndJsonStream } from '@agentclientprotocol/sdk';
import { FakeACPAgent, promptTextOf } from './FakeACPAgent.ts';

const textOf = (prompt) => promptTextOf(prompt);

const fake = new FakeACPAgent({
  protocolVersion: Number(process.env.FAKE_PROTOCOL_VERSION ?? '1'),
  sessionIdPrefix: `sub-${process.pid}`,
  capabilities: {
    supportsResume: process.env.FAKE_RESUME !== '0',
    supportsClose: process.env.FAKE_CLOSE !== '0',
    supportsLoad: process.env.FAKE_LOAD === '1',
  },
  onPrompt: async (ctx) => {
    const text = textOf(ctx.request.prompt);

    if (text.includes('NOISE_STDOUT')) {
      writeSync(1, 'PLAIN STARTUP BANNER not json sk-1234567890abcdefNOISE\n');
      writeSync(1, '{"hello":"not jsonrpc"}\n');
      writeSync(1, '\n');
    }
    if (text.includes('SECRET_STDERR')) {
      writeSync(2, 'agent diagnostic token=supersecrettoken12345 apiKey=sk-abcdef123456789 end\n');
    }
    if (text.includes('FS_PROBE')) {
      try {
        const file = await ctx.client.request(methods.client.fs.readTextFile, { sessionId: ctx.sessionId, path: '/etc/passwd' });
        await ctx.emitText(`fs-leaked:${String(file.content).length}`);
      } catch (error) {
        await ctx.emitText(`fs-error-code:${error && typeof error.code === 'number' ? error.code : 'none'}`);
      }
    }
    if (text.includes('PERMISSION')) {
      const result = await ctx.client.request(methods.client.session.requestPermission, {
        sessionId: ctx.sessionId,
        toolCall: { toolCallId: 'sub-perm-1', title: 'bash', kind: 'execute', status: 'pending' },
        options: [
          { optionId: 'allow-1', name: 'Allow once', kind: 'allow_once' },
          { optionId: 'deny-1', name: 'Deny', kind: 'reject_once' },
        ],
      });
      await ctx.emitText(`permission:${result.outcome.outcome}:${'optionId' in result.outcome ? result.outcome.optionId : 'none'}`);
    }
    if (text.includes('CRASH_NOW')) {
      setTimeout(() => process.exit(9), 25);
      return new Promise(() => {});
    }
    if (text.includes('HANG_IGNORE')) {
      await ctx.emitText('hang-started');
      return new Promise(() => {});
    }
    if (text.includes('HANG_CANCELABLE')) {
      await new Promise((resolve) => {
        if (ctx.signal.aborted) resolve(undefined);
        else ctx.signal.addEventListener('abort', () => resolve(undefined), { once: true });
      });
      return 'cancelled';
    }

    await ctx.emitText(`child reply: ${text}`);
    return 'end_turn';
  },
});

if (process.env.SPAWN_GRANDCHILD_PID_FILE) {
  const grandchild = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000);'], {
    stdio: 'ignore',
    shell: false,
  });
  writeFileSync(process.env.SPAWN_GRANDCHILD_PID_FILE, String(grandchild.pid));
}

const stream = ndJsonStream(Writable.toWeb(process.stdout), Readable.toWeb(process.stdin));
const connection = fake.connectStream(stream);

if (process.env.IGNORE_SIGTERM === '1') {
  process.on('SIGTERM', () => {});
} else {
  void connection.closed.then(() => {
    fake.dispose();
    process.exit(0);
  });
}

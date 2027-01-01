import type * as GrindPluginModule from './app/GrindPlugin';
import { MCP_BRIDGE_FLAG, runMCPStdioBridgeFromEnv } from './mcp/MCPStdioBridge';

if (process.argv.includes(MCP_BRIDGE_FLAG)) {
  void runMCPStdioBridgeFromEnv().then(
    (code) => process.exit(code),
    () => process.exit(1),
  );
} else {
  const { GrindPlugin } = require('./app/GrindPlugin') as typeof GrindPluginModule;
  if (typeof __filename === 'string' && __filename.endsWith('main.js')) {
    GrindPlugin.bundleFilePath = __filename;
  }
  module.exports = { GrindPlugin, default: GrindPlugin };
}

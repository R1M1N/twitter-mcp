// src/utils/toolRegistry.ts
const registeredTools = new Set<string>();

export function registerToolOnce(
  server: any,
  name: string,
  description: string,
  inputSchema: any,
  handler: (...args: any[]) => any
) {
  if (registeredTools.has(name)) {
    console.log(`⚠️ Tool "${name}" already registered. Skipping.`);
    return;
  }

  server.tool(name, description, inputSchema, handler);
  registeredTools.add(name);
  console.log(`✅ Tool "${name}" registered successfully.`);
}
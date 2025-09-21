#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; // ✅ Use this directly
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { initDatabase } from './config/database.js';
import { TwitterService } from './services/twitter.js';
import { SchedulerService } from './services/scheduler.js';
import { OllamaService } from './services/ollama.js';
import { registerBasicTwitterTools } from './tools/basic-twitter.js';
import { registerSchedulerTools } from './tools/scheduler.js';
import { registerAnalyticsTools } from './tools/analytics.js';
import { registerContentGeneratorTools } from './tools/content-generator.js';


async function main() {
  // Initialize database
  await initDatabase();
  
  // Create services
  const twitterService = new TwitterService();
  await twitterService.initialize();
  const schedulerService = new SchedulerService(twitterService);
  const ollamaService = new OllamaService();
  
  // Start scheduler
  schedulerService.start();
  
  // ✅ Create MCP server using McpServer directly
  const server = new McpServer(
    {
      name: 'twitter-mcp-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {}, // or whatever capabilities you need
      },
    }
  );
  
  // Register tools — now server.tool() exists!
  registerBasicTwitterTools(server, twitterService);
  registerSchedulerTools(server, schedulerService, ollamaService);
  registerAnalyticsTools(server, twitterService);
  registerContentGeneratorTools(server, twitterService, ollamaService);
  
  // Connect to transport
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  console.log('Twitter MCP server started'); // ✅ changed from error to log
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
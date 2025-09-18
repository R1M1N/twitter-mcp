#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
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
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

async function main() {
  // Initialize database
  await initDatabase();
  
  // Create services
  const twitterService = new TwitterService();
  const schedulerService = new SchedulerService(twitterService);
  const ollamaService = new OllamaService();
  
  // Start scheduler
  schedulerService.start();
  
  // Create MCP server
  const server = new Server(
    {
      name: 'twitter-mcp-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  ) as unknown as McpServer;
  
  // Register tools
  registerBasicTwitterTools(server, twitterService);
  registerSchedulerTools(server, schedulerService, ollamaService);
  registerAnalyticsTools(server, twitterService);
  registerContentGeneratorTools(server, twitterService, ollamaService);
  
  // Connect to transport
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  console.error('Twitter MCP server started');
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
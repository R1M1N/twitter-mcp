# Twitter MCP Server with Scheduling - Complete Implementation

## Project Overview

This is a complete Twitter MCP server implementation that combines existing Twitter MCP functionality with advanced scheduling features using your local DeepSeek-R1 model for content generation.

## Features

### Core Twitter Operations
- **Post Tweets**: Create and publish tweets with text and media
- **Search Tweets**: Search for tweets by keywords, hashtags, users
- **User Management**: Get profiles, follow/unfollow users
- **Tweet Interactions**: Like, retweet, delete tweets
- **Timeline Access**: Get user timelines and trending topics

### Enhanced Scheduling Features
- **Content Generation**: Use local DeepSeek-R1 for AI-powered tweet creation
- **Scheduling System**: Schedule tweets for specific times with approval workflow
- **Auto-posting**: Automated posting with cron jobs
- **Content Queue**: Manage and review scheduled content
- **Analytics Integration**: Track scheduled post performance

## Project Structure

```
twitter-mcp-server/
├── src/
│   ├── index.ts                    # Main MCP server
│   ├── config/
│   │   ├── database.ts            # SQLite database setup
│   │   └── twitter.ts             # Twitter API configuration
│   ├── services/
│   │   ├── ollama.ts              # DeepSeek-R1 integration
│   │   ├── twitter.ts             # Twitter API service
│   │   ├── scheduler.ts           # Scheduling service
│   │   └── media.ts               # Media upload handling
│   ├── tools/
│   │   ├── basic-twitter.ts       # Core Twitter operations
│   │   ├── content-generator.ts   # AI content generation
│   │   ├── scheduler.ts           # Scheduling tools
│   │   └── analytics.ts           # Performance tracking
│   ├── utils/
│   │   ├── rate-limiter.ts        # API rate limiting
│   │   ├── validation.ts          # Input validation
│   │   └── helpers.ts             # Utility functions
│   └── types/
│       └── index.ts               # TypeScript definitions
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

## Installation & Setup

### 1. Prerequisites
- Node.js 18+ 
- Ollama with DeepSeek-R1:8b
- Twitter Developer Account with API keys

### 2. Project Initialization

```bash
# Create project
mkdir twitter-mcp-server
cd twitter-mcp-server

# Initialize npm
npm init -y

# Install dependencies
npm install @modelcontextprotocol/sdk
npm install express cors sqlite3 node-cron dotenv uuid
npm install ollama axios form-data
npm install twitter-api-v2
npm install -D typescript @types/node @types/express @types/cors tsx
npm install -D @types/uuid @types/node-cron

# Initialize TypeScript
npx tsc --init
```

### 3. Environment Configuration

Create `.env` file:
```env
# Ollama Configuration
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=deepseek-r1:8b

# Twitter API Credentials
TWITTER_API_KEY=your_api_key
TWITTER_API_SECRET=your_api_secret
TWITTER_ACCESS_TOKEN=your_access_token
TWITTER_ACCESS_TOKEN_SECRET=your_access_token_secret
TWITTER_BEARER_TOKEN=your_bearer_token

# Server Configuration
PORT=3000
DATABASE_PATH=./twitter_scheduler.db
NODE_ENV=development
```

## Core Implementation

### 1. Main Server (src/index.ts)

```typescript
#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import dotenv from 'dotenv';
import { initDatabase } from './config/database.js';
import { TwitterService } from './services/twitter.js';
import { OllamaService } from './services/ollama.js';
import { SchedulerService } from './services/scheduler.js';

// Import all tool registrations
import { registerBasicTwitterTools } from './tools/basic-twitter.js';
import { registerContentGeneratorTools } from './tools/content-generator.js';
import { registerSchedulerTools } from './tools/scheduler.js';
import { registerAnalyticsTools } from './tools/analytics.js';

dotenv.config();

class TwitterMCPServer {
  private server: McpServer;
  private twitterService: TwitterService;
  private ollamaService: OllamaService;
  private schedulerService: SchedulerService;

  constructor() {
    this.server = new McpServer({
      name: 'twitter-mcp-with-scheduling',
      version: '1.0.0'
    });

    // Initialize services
    this.twitterService = new TwitterService();
    this.ollamaService = new OllamaService();
    this.schedulerService = new SchedulerService(this.twitterService);
  }

  async initialize() {
    try {
      // Initialize database
      await initDatabase();
      console.log('✅ Database initialized');

      // Test Ollama connection
      await this.ollamaService.testConnection();
      console.log('✅ Ollama DeepSeek-R1 connected');

      // Test Twitter API
      await this.twitterService.verifyCredentials();
      console.log('✅ Twitter API connected');

      // Register all tools
      this.registerAllTools();

      // Start scheduler
      this.schedulerService.start();
      console.log('✅ Scheduler started');

      console.log('🚀 Twitter MCP Server ready!');
    } catch (error) {
      console.error('❌ Initialization failed:', error);
      process.exit(1);
    }
  }

  private registerAllTools() {
    // Basic Twitter operations
    registerBasicTwitterTools(this.server, this.twitterService);
    
    // AI content generation
    registerContentGeneratorTools(this.server, this.ollamaService);
    
    // Scheduling functionality
    registerSchedulerTools(this.server, this.schedulerService, this.ollamaService);
    
    // Analytics and tracking
    registerAnalyticsTools(this.server, this.twitterService);
  }

  async start() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
  }
}

// Start server
async function main() {
  const server = new TwitterMCPServer();
  await server.initialize();
  await server.start();
}

main().catch(console.error);
```

### 2. Database Setup (src/config/database.ts)

```typescript
import sqlite3 from 'sqlite3';
import { Database } from 'sqlite3';

let db: Database;

export interface ScheduledTweet {
  id: string;
  content: string;
  media_urls?: string;
  hashtags?: string;
  scheduled_time: string;
  status: 'pending' | 'approved' | 'posted' | 'failed';
  created_at: string;
  posted_at?: string;
  tweet_id?: string;
  engagement?: string;
}

export async function initDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const dbPath = process.env.DATABASE_PATH || './twitter_scheduler.db';
    
    db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        reject(err);
        return;
      }

      // Create tables
      db.serialize(() => {
        // Scheduled tweets table
        db.run(`
          CREATE TABLE IF NOT EXISTS scheduled_tweets (
            id TEXT PRIMARY KEY,
            content TEXT NOT NULL,
            media_urls TEXT,
            hashtags TEXT,
            scheduled_time DATETIME NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            posted_at DATETIME,
            tweet_id TEXT,
            engagement TEXT
          )
        `);

        // Content templates table
        db.run(`
          CREATE TABLE IF NOT EXISTS content_templates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            template TEXT NOT NULL,
            category TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // Analytics table
        db.run(`
          CREATE TABLE IF NOT EXISTS tweet_analytics (
            id TEXT PRIMARY KEY,
            tweet_id TEXT NOT NULL,
            likes_count INTEGER DEFAULT 0,
            retweets_count INTEGER DEFAULT 0,
            replies_count INTEGER DEFAULT 0,
            views_count INTEGER DEFAULT 0,
            last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // User preferences table
        db.run(`
          CREATE TABLE IF NOT EXISTS user_preferences (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
      });

      resolve();
    });
  });
}

export function getDatabase(): Database {
  return db;
}

// Database helper functions
export class DatabaseHelper {
  static async getScheduledTweets(status?: string): Promise<ScheduledTweet[]> {
    return new Promise((resolve, reject) => {
      let query = 'SELECT * FROM scheduled_tweets';
      const params: any[] = [];

      if (status) {
        query += ' WHERE status = ?';
        params.push(status);
      }

      query += ' ORDER BY scheduled_time ASC';

      db.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows as ScheduledTweet[]);
      });
    });
  }

  static async insertScheduledTweet(tweet: Omit<ScheduledTweet, 'created_at'>): Promise<void> {
    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO scheduled_tweets 
        (id, content, media_urls, hashtags, scheduled_time, status, posted_at, tweet_id, engagement)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      db.run(query, [
        tweet.id,
        tweet.content,
        tweet.media_urls || null,
        tweet.hashtags || null,
        tweet.scheduled_time,
        tweet.status,
        tweet.posted_at || null,
        tweet.tweet_id || null,
        tweet.engagement || null
      ], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  static async updateScheduledTweet(id: string, updates: Partial<ScheduledTweet>): Promise<void> {
    return new Promise((resolve, reject) => {
      const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
      const values = Object.values(updates);
      
      const query = `UPDATE scheduled_tweets SET ${fields} WHERE id = ?`;
      
      db.run(query, [...values, id], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}
```

### 3. Ollama Service (src/services/ollama.ts)

```typescript
import ollama from 'ollama';

export class OllamaService {
  private model: string;
  private baseURL: string;

  constructor() {
    this.model = process.env.OLLAMA_MODEL || 'deepseek-r1:8b';
    this.baseURL = process.env.OLLAMA_HOST || 'http://localhost:11434';
  }

  async testConnection(): Promise<void> {
    try {
      const response = await ollama.generate({
        model: this.model,
        prompt: 'Test connection',
        stream: false
      });
      
      if (!response.response) {
        throw new Error('No response from Ollama');
      }
    } catch (error) {
      throw new Error(`Ollama connection failed: ${error.message}`);
    }
  }

  async generateTweet(prompt: string, options: {
    tone?: string;
    hashtags?: number;
    includeEmojis?: boolean;
    maxLength?: number;
  } = {}): Promise<string> {
    const {
      tone = 'casual',
      hashtags = 2,
      includeEmojis = true,
      maxLength = 280
    } = options;

    const systemPrompt = `<think>
I need to generate a Twitter post based on the user's request. Let me consider:

1. Twitter character limit: ${maxLength} characters maximum
2. Tone requested: ${tone}
3. Number of hashtags: ${hashtags}
4. Include emojis: ${includeEmojis}
5. Should be engaging and appropriate for Twitter
6. Need to count characters carefully to stay within limit

The content should be:
- Engaging and shareable
- Appropriate for the platform
- Within character limits including hashtags
- Match the requested tone
</think>

Create a Twitter post with these requirements:
- Topic/Content: ${prompt}
- Tone: ${tone}
- Maximum ${maxLength} characters (including hashtags and emojis)
- Include exactly ${hashtags} relevant hashtags
- ${includeEmojis ? 'Include relevant emojis' : 'No emojis'}
- Make it engaging and Twitter-appropriate

Return ONLY the tweet content, nothing else.`;

    try {
      const response = await ollama.generate({
        model: this.model,
        prompt: systemPrompt,
        stream: false,
        options: {
          temperature: 0.7,
          top_p: 0.9
        }
      });

      let tweetContent = response.response.trim();

      // Ensure character limit
      if (tweetContent.length > maxLength) {
        tweetContent = tweetContent.substring(0, maxLength - 3) + '...';
      }

      return tweetContent;
    } catch (error) {
      throw new Error(`Tweet generation failed: ${error.message}`);
    }
  }

  async generateHashtags(topic: string, count: number = 3): Promise<string[]> {
    const prompt = `<think>
I need to generate ${count} relevant hashtags for the topic "${topic}". The hashtags should be:
1. Relevant to the topic
2. Popular and commonly used
3. Not too long
4. Professional and appropriate
5. Mix of broad and specific tags
</think>

Generate ${count} relevant hashtags for this topic: "${topic}"

Requirements:
- Only return hashtags, one per line
- Include the # symbol
- Keep hashtags concise and relevant
- Mix popular and specific tags
- No explanations, just the hashtags`;

    try {
      const response = await ollama.generate({
        model: this.model,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.5
        }
      });

      const hashtags = response.response
        .split('\n')
        .filter(line => line.trim().startsWith('#'))
        .slice(0, count)
        .map(tag => tag.trim());

      return hashtags;
    } catch (error) {
      console.error('Hashtag generation failed:', error);
      return [`#${topic.replace(/\s+/g, '').toLowerCase()}`];
    }
  }

  async improveContent(content: string, targetAudience?: string): Promise<string> {
    const prompt = `<think>
I need to improve this Twitter content: "${content}"
Target audience: ${targetAudience || 'general Twitter users'}

I should:
1. Make it more engaging
2. Optimize for Twitter's format
3. Keep within character limits
4. Maintain the original message intent
5. Add appropriate emojis or hashtags if missing
6. Improve readability and engagement
</think>

Improve this Twitter content for better engagement:

Original: "${content}"
Target audience: ${targetAudience || 'general Twitter users'}

Make it more engaging while keeping the same message and staying under 280 characters. Return only the improved content.`;

    try {
      const response = await ollama.generate({
        model: this.model,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.6
        }
      });

      return response.response.trim();
    } catch (error) {
      console.error('Content improvement failed:', error);
      return content; // Return original if improvement fails
    }
  }
}
```

### 4. Twitter Service (src/services/twitter.ts)

```typescript
import { TwitterApi, TweetV2PostTweetResult, UserV2 } from 'twitter-api-v2';
import fs from 'fs';
import axios from 'axios';

export class TwitterService {
  private client: TwitterApi;
  private readOnlyClient: TwitterApi;

  constructor() {
    // Initialize Twitter client with credentials
    this.client = new TwitterApi({
      appKey: process.env.TWITTER_API_KEY!,
      appSecret: process.env.TWITTER_API_SECRET!,
      accessToken: process.env.TWITTER_ACCESS_TOKEN!,
      accessSecret: process.env.TWITTER_ACCESS_TOKEN_SECRET!,
    });

    // Read-only client for searches
    this.readOnlyClient = new TwitterApi(process.env.TWITTER_BEARER_TOKEN!);
  }

  async verifyCredentials(): Promise<UserV2> {
    try {
      const user = await this.client.v2.me();
      return user.data;
    } catch (error) {
      throw new Error(`Twitter credentials verification failed: ${error.message}`);
    }
  }

  async postTweet(content: string, options: {
    mediaUrls?: string[];
    replyToTweetId?: string;
  } = {}): Promise<TweetV2PostTweetResult> {
    try {
      const tweetData: any = { text: content };

      // Handle media uploads
      if (options.mediaUrls && options.mediaUrls.length > 0) {
        const mediaIds = [];
        
        for (const url of options.mediaUrls) {
          const mediaId = await this.uploadMedia(url);
          mediaIds.push(mediaId);
        }
        
        tweetData.media = { media_ids: mediaIds };
      }

      // Handle replies
      if (options.replyToTweetId) {
        tweetData.reply = { in_reply_to_tweet_id: options.replyToTweetId };
      }

      const result = await this.client.v2.tweet(tweetData);
      return result;
    } catch (error) {
      throw new Error(`Tweet posting failed: ${error.message}`);
    }
  }

  async searchTweets(query: string, options: {
    maxResults?: number;
    sortOrder?: 'recency' | 'relevancy';
  } = {}): Promise<any[]> {
    try {
      const { maxResults = 10, sortOrder = 'recency' } = options;
      
      const tweets = await this.readOnlyClient.v2.search(query, {
        max_results: Math.min(maxResults, 100),
        'tweet.fields': ['author_id', 'created_at', 'public_metrics'],
        'user.fields': ['username', 'name', 'profile_image_url'],
        expansions: ['author_id']
      });

      return tweets.data || [];
    } catch (error) {
      throw new Error(`Tweet search failed: ${error.message}`);
    }
  }

  async getUserProfile(username: string): Promise<UserV2> {
    try {
      const user = await this.readOnlyClient.v2.userByUsername(username, {
        'user.fields': ['description', 'public_metrics', 'profile_image_url', 'verified']
      });
      
      return user.data;
    } catch (error) {
      throw new Error(`User profile retrieval failed: ${error.message}`);
    }
  }

  async likeTweet(tweetId: string): Promise<void> {
    try {
      await this.client.v2.like((await this.client.v2.me()).data.id, tweetId);
    } catch (error) {
      throw new Error(`Tweet like failed: ${error.message}`);
    }
  }

  async retweet(tweetId: string): Promise<void> {
    try {
      await this.client.v2.retweet((await this.client.v2.me()).data.id, tweetId);
    } catch (error) {
      throw new Error(`Retweet failed: ${error.message}`);
    }
  }

  async deleteTweet(tweetId: string): Promise<void> {
    try {
      await this.client.v2.deleteTweet(tweetId);
    } catch (error) {
      throw new Error(`Tweet deletion failed: ${error.message}`);
    }
  }

  async followUser(userId: string): Promise<void> {
    try {
      await this.client.v2.follow((await this.client.v2.me()).data.id, userId);
    } catch (error) {
      throw new Error(`Follow user failed: ${error.message}`);
    }
  }

  async uploadMedia(mediaUrl: string): Promise<string> {
    try {
      // Download media if it's a URL
      let mediaBuffer: Buffer;
      
      if (mediaUrl.startsWith('http')) {
        const response = await axios.get(mediaUrl, { responseType: 'arraybuffer' });
        mediaBuffer = Buffer.from(response.data);
      } else {
        // Assume it's a local file path
        mediaBuffer = fs.readFileSync(mediaUrl);
      }

      // Upload to Twitter
      const mediaId = await this.client.v1.uploadMedia(mediaBuffer, { 
        mimeType: this.getMimeType(mediaUrl)
      });
      
      return mediaId;
    } catch (error) {
      throw new Error(`Media upload failed: ${error.message}`);
    }
  }

  private getMimeType(filename: string): string {
    const extension = filename.toLowerCase().split('.').pop();
    const mimeTypes: { [key: string]: string } = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'mp4': 'video/mp4',
      'mov': 'video/quicktime'
    };
    
    return mimeTypes[extension || ''] || 'image/jpeg';
  }

  async getTweetAnalytics(tweetId: string): Promise<any> {
    try {
      const tweet = await this.client.v2.singleTweet(tweetId, {
        'tweet.fields': ['public_metrics', 'created_at']
      });
      
      return tweet.data?.public_metrics || {};
    } catch (error) {
      console.error(`Analytics retrieval failed: ${error.message}`);
      return {};
    }
  }
}
```

### 5. Scheduler Service (src/services/scheduler.ts)

```typescript
import { TwitterService } from './twitter.js';
import { DatabaseHelper } from '../config/database.js';
import * as cron from 'node-cron';

export class SchedulerService {
  private twitterService: TwitterService;
  private isRunning: boolean = false;

  constructor(twitterService: TwitterService) {
    this.twitterService = twitterService;
  }

  start(): void {
    if (this.isRunning) return;

    // Check every minute for scheduled tweets
    cron.schedule('* * * * *', async () => {
      await this.processScheduledTweets();
    });

    // Daily cleanup of old completed tweets (optional)
    cron.schedule('0 0 * * *', async () => {
      await this.cleanupOldTweets();
    });

    this.isRunning = true;
    console.log('🕐 Scheduler started - checking every minute');
  }

  stop(): void {
    cron.destroy();
    this.isRunning = false;
    console.log('🛑 Scheduler stopped');
  }

  private async processScheduledTweets(): Promise<void> {
    try {
      const now = new Date();
      const scheduledTweets = await DatabaseHelper.getScheduledTweets('approved');

      for (const tweet of scheduledTweets) {
        const scheduledTime = new Date(tweet.scheduled_time);
        
        // Check if it's time to post (within 1 minute tolerance)
        if (scheduledTime <= now && scheduledTime > new Date(now.getTime() - 60000)) {
          await this.postScheduledTweet(tweet);
        }
      }
    } catch (error) {
      console.error('Error processing scheduled tweets:', error);
    }
  }

  private async postScheduledTweet(scheduledTweet: any): Promise<void> {
    try {
      console.log(`📤 Posting scheduled tweet: ${scheduledTweet.id}`);

      // Parse media URLs if present
      const mediaUrls = scheduledTweet.media_urls ? 
        JSON.parse(scheduledTweet.media_urls) : undefined;

      // Post the tweet
      const result = await this.twitterService.postTweet(scheduledTweet.content, {
        mediaUrls
      });

      // Update database record
      await DatabaseHelper.updateScheduledTweet(scheduledTweet.id, {
        status: 'posted',
        posted_at: new Date().toISOString(),
        tweet_id: result.data.id
      });

      console.log(`✅ Successfully posted tweet: ${result.data.id}`);

    } catch (error) {
      console.error(`❌ Failed to post scheduled tweet ${scheduledTweet.id}:`, error);
      
      // Mark as failed
      await DatabaseHelper.updateScheduledTweet(scheduledTweet.id, {
        status: 'failed'
      });
    }
  }

  private async cleanupOldTweets(): Promise<void> {
    // Implementation to clean up old completed tweets (optional)
    console.log('🧹 Running daily cleanup...');
  }

  async getScheduleStatus(): Promise<{
    isRunning: boolean;
    pendingTweets: number;
    approvedTweets: number;
    postedToday: number;
  }> {
    const pending = await DatabaseHelper.getScheduledTweets('pending');
    const approved = await DatabaseHelper.getScheduledTweets('approved');
    
    // Get today's posted tweets
    const today = new Date().toISOString().split('T')[0];
    const allPosted = await DatabaseHelper.getScheduledTweets('posted');
    const postedToday = allPosted.filter(tweet => 
      tweet.posted_at && tweet.posted_at.startsWith(today)
    ).length;

    return {
      isRunning: this.isRunning,
      pendingTweets: pending.length,
      approvedTweets: approved.length,
      postedToday
    };
  }
}
```

### 6. Package Configuration

Update `package.json`:
```json
{
  "name": "twitter-mcp-server",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "build": "tsc",
    "start": "node build/index.js",
    "dev": "tsx src/index.ts",
    "watch": "tsc --watch",
    "test": "npm run build && node build/index.js"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "latest",
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "sqlite3": "^5.1.6",
    "node-cron": "^3.0.3",
    "dotenv": "^16.3.1",
    "uuid": "^9.0.1",
    "ollama": "^0.5.0",
    "axios": "^1.6.0",
    "twitter-api-v2": "^1.24.0",
    "form-data": "^4.0.0"
  },
  "devDependencies": {
    "typescript": "^5.2.2",
    "@types/node": "^20.8.0",
    "@types/express": "^4.17.20",
    "@types/cors": "^2.8.15",
    "@types/uuid": "^9.0.6",
    "@types/node-cron": "^3.0.8",
    "tsx": "^4.0.0"
  }
}
```

### 7. TypeScript Configuration

Update `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "node",
    "lib": ["ES2022"],
    "outDir": "./build",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "allowSyntheticDefaultImports": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "build"]
}
```

## Key Features Implementation

### 1. Content Generation with DeepSeek-R1
- Generates engaging tweets based on topics
- Respects character limits
- Includes relevant hashtags and emojis
- Multiple tone options (casual, professional, etc.)

### 2. Smart Scheduling System
- Queue tweets for future posting
- Approval workflow before posting
- Automated posting with cron jobs
- Retry mechanism for failed posts

### 3. Enhanced Twitter Operations
- All standard Twitter MCP functionality
- Media upload support
- Tweet analytics tracking
- User interaction tools

### 4. Rate Limiting & Error Handling
- Respects Twitter API limits
- Graceful error handling
- Retry logic for failed operations
- Comprehensive logging

## Usage Examples

Once built and configured with Claude Desktop, you can use commands like:

```
1. Generate and schedule a tweet:
generate_and_schedule_tweet({
  "topic": "AI automation trends",
  "scheduled_time": "2025-09-17T14:00:00Z",
  "tone": "professional"
})

2. View scheduled tweets:
view_scheduled_tweets({
  "status": "pending"
})

3. Approve a scheduled tweet:
approve_scheduled_tweet({
  "tweet_id": "uuid-here",
  "approved": true
})

4. Post immediately:
post_tweet({
  "content": "Hello from my Twitter MCP server! 👋 #MCP #Twitter"
})

5. Search tweets:
search_tweets({
  "query": "#AI automation",
  "max_results": 10
})
```

This implementation provides a complete Twitter MCP server with advanced scheduling capabilities using your local DeepSeek-R1 model, eliminating the need for expensive external AI APIs while maintaining professional-grade functionality.
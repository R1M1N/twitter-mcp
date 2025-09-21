// src/tools/content-generator.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { TwitterService } from '../services/twitter.js';
import { OllamaService } from '../services/ollama.js';
import { registerToolOnce } from '../utils/toolRegistry.js';

export function registerContentGeneratorTools(server: McpServer, twitterService: TwitterService, ollamaService: OllamaService) {
  // Generate Tweet Content Tool
  registerToolOnce(
    server,
    'generate_tweet_content',
    'Generate tweet content about a specific topic',
    {
      topic: z.string().min(1).describe('Topic to generate content about'),
      tone: z.enum(['casual', 'professional', 'humorous', 'inspirational', 'educational'])
        .default('casual').describe('Tone for the content'),
      hashtags: z.number().min(0).max(5).default(2).describe('Number of hashtags to include'),
      include_emojis: z.boolean().default(true).describe('Whether to include emojis'),
      max_length: z.number().min(1).max(280).default(280).describe('Maximum character length')
    },
    async ({ topic, tone, hashtags, include_emojis, max_length }) => {
      try {
        console.log(`🤖 Generating tweet content about: ${topic}`);

        const content = await ollamaService.generateTweet(topic, {
          tone,
          hashtags,
          includeEmojis: include_emojis,
          maxLength: max_length
        });

        let suggestedHashtags: string[] = [];
        if (hashtags > 0) {
          suggestedHashtags = await ollamaService.generateHashtags(topic, hashtags);
        }

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              topic: topic,
              generated_content: content,
              tone: tone,
              suggested_hashtags: suggestedHashtags,
              character_count: content.length,
              message: 'Content generated successfully!'
            }, null, 2)
          }]
        };
      } catch (error: any) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message,
              message: 'Failed to generate tweet content'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Generate Hashtags Tool
  registerToolOnce(
    server,
    'generate_hashtags',
    'Generate relevant hashtags for a topic',
    {
      topic: z.string().min(1).describe('Topic to generate hashtags for'),
      count: z.number().min(1).max(10).default(3).describe('Number of hashtags to generate')
    },
    async ({ topic, count }) => {
      try {
        const hashtags = await ollamaService.generateHashtags(topic, count);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              topic: topic,
              hashtags: hashtags,
              count: hashtags.length,
              message: 'Hashtags generated successfully!'
            }, null, 2)
          }]
        };
      } catch (error: any) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message,
              message: 'Failed to generate hashtags'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Improve Content Tool
  registerToolOnce(
    server,
    'improve_content',
    'Improve existing content to make it more engaging',
    {
      content: z.string().min(1).describe('Content to improve'),
      target_audience: z.string().optional().describe('Target audience for the content')
    },
    async ({ content, target_audience }) => {
      try {
        const improvedContent = await ollamaService.improveContent(content, target_audience);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              original_content: content,
              improved_content: improvedContent,
              original_length: content.length,
              improved_length: improvedContent.length,
              message: 'Content improved successfully!'
            }, null, 2)
          }]
        };
      } catch (error: any) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message,
              message: 'Failed to improve content'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Generate Thread Tool
  registerToolOnce(
    server,
    'generate_thread',
    'Generate a Twitter thread on a specific topic',
    {
      topic: z.string().min(1).describe('Topic to generate thread about'),
      tweet_count: z.number().min(2).max(10).default(3).describe('Number of tweets in the thread'),
      tone: z.enum(['casual', 'professional', 'educational', 'storytelling'])
        .default('casual').describe('Tone for the thread'),
      include_emojis: z.boolean().default(true).describe('Whether to include emojis')
    },
    async ({ topic, tweet_count, tone, include_emojis }) => {
      try {
        console.log(`🤖 Generating thread about: ${topic}`);

        const thread = [];
        for (let i = 0; i < tweet_count; i++) {
          const prompt = `
            Generate tweet ${i + 1} of ${tweet_count} for a Twitter thread about "${topic}".
            The tone should be ${tone}.
            ${include_emojis ? 'Include relevant emojis.' : 'Do not include emojis.'}
            Maximum length: 280 characters.
            
            Return only the tweet text without any additional explanation.
          `;

          const response = await fetch('http://localhost:11434/api/generate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model: 'llama2',
              prompt,
              stream: false
            })
          });

          const data = await response.json();
          thread.push(data.response.trim());
        }

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              topic: topic,
              thread: thread,
              tweet_count: thread.length,
              tone: tone,
              total_characters: thread.reduce((sum, tweet) => sum + tweet.length, 0),
              message: 'Thread generated successfully!'
            }, null, 2)
          }]
        };
      } catch (error: any) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message,
              message: 'Failed to generate thread'
            }, null, 2)
          }]
        };
      }
    }
  );
}
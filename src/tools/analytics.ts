// src/tools/analytics.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { TwitterService } from '../services/twitter.js';
import { registerToolOnce } from '../utils/toolRegistry.js';

export function registerAnalyticsTools(server: McpServer, twitterService: TwitterService) {
  // Get Tweet Analytics Tool
  registerToolOnce(
    server,
    'get_tweet_analytics',
    'Get analytics for a tweet by ID',
    {
      tweet_id: z.string().min(1).describe('Tweet ID to get analytics for')
    },
    async ({ tweet_id }) => {
      try {
        const analytics = await twitterService.getTweetAnalytics(tweet_id);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: tweet_id,
              analytics: analytics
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
              message: 'Failed to get tweet analytics'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Compare Tweet Analytics Tool
  registerToolOnce(
    server,
    'compare_tweet_analytics',
    'Compare analytics for multiple tweets',
    {
      tweet_ids: z.array(z.string()).min(1).max(10).describe('Array of tweet IDs to compare')
    },
    async ({ tweet_ids }) => {
      try {
        const analyticsPromises = tweet_ids.map((id: string) =>
          twitterService.getTweetAnalytics(id)
            .then(data => ({ id, data }))
            .catch(error => ({ id, error: error.message }))
        );

        const results = await Promise.all(analyticsPromises);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              comparison: results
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
              message: 'Failed to compare tweet analytics'
            }, null, 2)
          }]
        };
      }
    }
  );
}
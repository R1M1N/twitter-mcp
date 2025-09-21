// src/tools/basic-twitter.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { TwitterService } from '../services/twitter.js';
import { registerToolOnce } from '../utils/toolRegistry.js';

export function registerBasicTwitterTools(server: McpServer, twitterService: TwitterService) {
  // Post Tweet Tool
  registerToolOnce(
    server,
    'post_tweet',
    'Post a tweet with optional media and reply functionality',
    {
      content: z.string().min(1).max(280).describe('Tweet content'),
      media_urls: z.array(z.string()).optional().describe('Media URLs to attach'),
      reply_to: z.string().optional().describe('Tweet ID to reply to')
    },
    async ({ content, media_urls, reply_to }) => {
      try {
        const options: { mediaUrls?: string[]; replyToTweetId?: string } = {};
        if (media_urls && media_urls.length > 0) options.mediaUrls = media_urls;
        if (reply_to) options.replyToTweetId = reply_to;

        const result = await twitterService.postTweet(content, options);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: result.data.id,
              content: content,
              posted_at: new Date().toISOString(),
              character_count: content.length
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
              message: 'Failed to post tweet'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Search Tweets Tool
  registerToolOnce(
    server,
    'search_tweets',
    'Search for tweets by query',
    {
      query: z.string().min(1).describe('Search query'),
      max_results: z.number().min(1).max(100).default(10).describe('Maximum results to return'),
      sort_order: z.enum(['recency', 'relevancy']).default('recency').describe('Sort order')
    },
    async ({ query, max_results, sort_order }) => {
      try {
        const tweets = await twitterService.searchTweets(query, {
          maxResults: max_results,
          sortOrder: sort_order
        });

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              query: query,
              results_count: tweets.length,
              tweets: tweets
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
              message: 'Failed to search tweets'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Get User Profile Tool
  registerToolOnce(
    server,
    'get_user_profile',
    'Get user profile information by username',
    {
      username: z.string().min(1).describe('Twitter username (without @)')
    },
    async ({ username }) => {
      try {
        const user = await twitterService.getUserProfile(username);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              user: user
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
              message: 'Failed to get user profile'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Like Tweet Tool
  registerToolOnce(
    server,
    'like_tweet',
    'Like a tweet by ID',
    {
      tweet_id: z.string().min(1).describe('Tweet ID to like')
    },
    async ({ tweet_id }) => {
      try {
        await twitterService.likeTweet(tweet_id);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: tweet_id,
              action: 'liked'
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
              message: 'Failed to like tweet'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Retweet Tool
  registerToolOnce(
    server,
    'retweet',
    'Retweet a tweet by ID',
    {
      tweet_id: z.string().min(1).describe('Tweet ID to retweet')
    },
    async ({ tweet_id }) => {
      try {
        await twitterService.retweet(tweet_id);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: tweet_id,
              action: 'retweeted'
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
              message: 'Failed to retweet'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Delete Tweet Tool
  registerToolOnce(
    server,
    'delete_tweet',
    'Delete a tweet by ID',
    {
      tweet_id: z.string().min(1).describe('Tweet ID to delete')
    },
    async ({ tweet_id }) => {
      try {
        await twitterService.deleteTweet(tweet_id);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: tweet_id,
              action: 'deleted'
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
              message: 'Failed to delete tweet'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Follow User Tool
  registerToolOnce(
    server,
    'follow_user',
    'Follow a user by ID',
    {
      user_id: z.string().min(1).describe('User ID to follow')
    },
    async ({ user_id }) => {
      try {
        await twitterService.followUser(user_id);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              user_id: user_id,
              action: 'followed'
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
              message: 'Failed to follow user'
            }, null, 2)
          }]
        };
      }
    }
  );
}
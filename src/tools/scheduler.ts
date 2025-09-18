import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SchedulerService } from '../services/scheduler.js';
import { OllamaService } from '../services/ollama.js';
import { DatabaseHelper } from '../config/database.js';
import { randomUUID } from 'crypto';

// Schema definitions
const ScheduleTweetSchema = z.object({
  content: z.string().min(1).max(280).describe('Tweet content to schedule'),
  scheduled_time: z.string().describe('When to post (ISO 8601 format: YYYY-MM-DDTHH:MM:SSZ)'),
  media_urls: z.array(z.string()).optional().describe('Optional media URLs'),
  auto_approve: z.boolean().default(false).describe('Auto-approve without manual review')
});

const GenerateAndScheduleSchema = z.object({
  topic: z.string().describe('Topic to generate content about'),
  scheduled_time: z.string().describe('When to post (ISO 8601 format)'),
  tone: z.enum(['casual', 'professional', 'humorous', 'inspirational'])
    .default('casual').describe('Tone for generated content'),
  hashtags: z.number().min(0).max(5).default(2).describe('Number of hashtags'),
  auto_approve: z.boolean().default(false).describe('Auto-approve without manual review')
});

const ViewScheduledTweetsSchema = z.object({
  status: z.enum(['pending', 'approved', 'posted', 'failed', 'all'])
    .default('all').describe('Filter by tweet status'),
  limit: z.number().min(1).max(50).default(10).describe('Maximum number of tweets to return')
});

const ApproveScheduledTweetSchema = z.object({
  tweet_id: z.string().describe('ID of the scheduled tweet'),
  approved: z.boolean().describe('Whether to approve (true) or reject (false)'),
  modifications: z.string().optional().describe('Optional content modifications')
});

const DeleteScheduledTweetSchema = z.object({
  tweet_id: z.string().describe('ID of the scheduled tweet to delete')
});

const GetSchedulerStatusSchema = z.object({});

export function registerSchedulerTools(
  server: McpServer, 
  schedulerService: SchedulerService, 
  ollamaService: OllamaService
) {

  // Schedule Tweet Tool
  server.tool(
    'schedule_tweet',
    'Schedule a tweet for future posting with approval workflow',
    ScheduleTweetSchema.shape,
    async ({ content, scheduled_time, media_urls, auto_approve }) => {
      try {
        const tweetId = randomUUID();
        const scheduledDate = new Date(scheduled_time);

        // Validate scheduled time
        if (scheduledDate <= new Date()) {
          throw new Error('Scheduled time must be in the future');
        }

        // Create scheduled tweet record
        const tweetData: any = {
          id: tweetId,
          content,
          scheduled_time: scheduledDate.toISOString(),
          status: auto_approve ? 'approved' : 'pending'
        };

        // Only add media_urls if it exists and has content
        if (media_urls && media_urls.length > 0) {
          tweetData.media_urls = JSON.stringify(media_urls);
        }

        await DatabaseHelper.insertScheduledTweet(tweetData);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: tweetId,
              content: content,
              scheduled_time: scheduledDate.toISOString(),
              status: auto_approve ? 'approved' : 'pending_approval',
              message: auto_approve ? 
                'Tweet scheduled and auto-approved!' : 
                'Tweet scheduled! Approval required before posting.',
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
              message: 'Failed to schedule tweet'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Generate and Schedule Tool
  server.tool(
    'generate_and_schedule_tweet',
    'Generate AI content and schedule it for posting',
    GenerateAndScheduleSchema.shape,
    async ({ topic, scheduled_time, tone, hashtags, auto_approve }) => {
      try {
        console.log(`🤖📅 Generating and scheduling tweet about: ${topic}`);

        // Generate content
        const content = await ollamaService.generateTweet(topic, {
          tone,
          hashtags,
          includeEmojis: true,
          maxLength: 280
        });

        const tweetId = randomUUID();
        const scheduledDate = new Date(scheduled_time);

        // Validate scheduled time
        if (scheduledDate <= new Date()) {
          throw new Error('Scheduled time must be in the future');
        }

        // Create scheduled tweet record without media_urls
        await DatabaseHelper.insertScheduledTweet({
          id: tweetId,
          content,
          scheduled_time: scheduledDate.toISOString(),
          status: auto_approve ? 'approved' : 'pending'
        });

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: tweetId,
              generated_content: content,
              topic: topic,
              tone: tone,
              scheduled_time: scheduledDate.toISOString(),
              status: auto_approve ? 'approved' : 'pending_approval',
              character_count: content.length,
              message: auto_approve ? 
                'Content generated and scheduled with auto-approval!' : 
                'Content generated and scheduled! Approval required before posting.'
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
              message: 'Failed to generate and schedule tweet'
            }, null, 2)
          }]
        };
      }
    }
  );

  // View Scheduled Tweets Tool
  server.tool(
    'view_scheduled_tweets',
    'View all scheduled tweets with filtering options',
    ViewScheduledTweetsSchema.shape,
    async ({ status, limit }) => {
      try {
        const tweets = await DatabaseHelper.getScheduledTweets(
          status === 'all' ? undefined : status
        );

        const limitedTweets = tweets.slice(0, limit);
        const formattedTweets = limitedTweets.map(tweet => ({
          id: tweet.id,
          content: tweet.content.substring(0, 100) + (tweet.content.length > 100 ? '...' : ''),
          full_content: tweet.content,
          scheduled_time: tweet.scheduled_time,
          status: tweet.status,
          created_at: tweet.created_at,
          posted_at: tweet.posted_at,
          tweet_id: tweet.tweet_id,
          character_count: tweet.content.length
        }));

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              filter_status: status,
              total_found: tweets.length,
              showing: limitedTweets.length,
              scheduled_tweets: formattedTweets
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
              message: 'Failed to retrieve scheduled tweets'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Approve Scheduled Tweet Tool
  server.tool(
    'approve_scheduled_tweet',
    'Approve or reject a scheduled tweet',
    ApproveScheduledTweetSchema.shape,
    async ({ tweet_id, approved, modifications }) => {
      try {
        const tweets = await DatabaseHelper.getScheduledTweets('pending');
        const tweet = tweets.find(t => t.id === tweet_id);

        if (!tweet) {
          throw new Error('Scheduled tweet not found or not pending approval');
        }

        let updateData: any = {
          status: approved ? 'approved' : 'failed'
        };

        // Apply modifications if provided
        if (modifications && approved) {
          updateData.content = modifications;
        }

        await DatabaseHelper.updateScheduledTweet(tweet_id, updateData);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: tweet_id,
              approved: approved,
              status: approved ? 'approved' : 'rejected',
              modifications_applied: !!modifications,
              message: approved ? 
                'Tweet approved and will be posted at scheduled time!' : 
                'Tweet rejected and will not be posted.'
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
              message: 'Failed to approve/reject tweet'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Delete Scheduled Tweet Tool
  server.tool(
    'delete_scheduled_tweet',
    'Delete a scheduled tweet before it is posted',
    DeleteScheduledTweetSchema.shape,
    async ({ tweet_id }) => {
      try {
        // Check if tweet exists and is not posted
        const tweets = await DatabaseHelper.getScheduledTweets();
        const tweet = tweets.find(t => t.id === tweet_id);

        if (!tweet) {
          throw new Error('Scheduled tweet not found');
        }

        if (tweet.status === 'posted') {
          throw new Error('Cannot delete a tweet that has already been posted');
        }

        // Mark as deleted in database
        await DatabaseHelper.updateScheduledTweet(tweet_id, { status: 'deleted' });

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              tweet_id: tweet_id,
              message: 'Scheduled tweet deleted successfully!'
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
              message: 'Failed to delete scheduled tweet'
            }, null, 2)
          }]
        };
      }
    }
  );

  // Get Scheduler Status Tool
  server.tool(
    'get_scheduler_status',
    'Get current status of the tweet scheduler',
    GetSchedulerStatusSchema.shape,
    async ({}) => {
      try {
        const status = await schedulerService.getScheduleStatus();

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              scheduler_running: status.isRunning,
              pending_tweets: status.pendingTweets,
              approved_tweets: status.approvedTweets,
              posted_today: status.postedToday,
              last_checked: new Date().toISOString(),
              message: status.isRunning ? 
                'Scheduler is running normally' : 
                'Scheduler is not running'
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
              message: 'Failed to get scheduler status'
            }, null, 2)
          }]
        };
      }
    }
  );
}
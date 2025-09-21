import { TwitterService } from './twitter.js';
import { DatabaseHelper } from '../config/database.js';
import * as cron from 'node-cron';

export class SchedulerService {
  private twitterService: TwitterService;
  private isRunning: boolean = false;
  private scheduledTasks: cron.ScheduledTask[] = [];

  constructor(twitterService: TwitterService) {
    this.twitterService = twitterService;
  }

  start(): void {
    if (this.isRunning) return;

    // Check every minute for scheduled tweets
    const minuteTask = cron.schedule('* * * * *', async () => {
      await this.processScheduledTweets();
    });

    // Daily cleanup of old completed tweets (optional)
    const dailyTask = cron.schedule('0 0 * * *', async () => {
      await this.cleanupOldTweets();
    });

    this.scheduledTasks.push(minuteTask, dailyTask);
    this.isRunning = true;
    console.log('🕐 Scheduler started - checking every minute');
  }

  stop(): void {
    this.scheduledTasks.forEach(task => task.destroy());
    this.scheduledTasks = [];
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
    } catch (error: any) {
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

    } catch (error: any) {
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
    const today = new Date().toISOString().substring(0, 10); // "2025-09-20"
    const allPosted = await DatabaseHelper.getScheduledTweets('posted');
    const postedToday = allPosted.filter(tweet => {
  return typeof tweet.posted_at === 'string' && tweet.posted_at.startsWith(today);
}).length;

    return {
      isRunning: this.isRunning,
      pendingTweets: pending.length,
      approvedTweets: approved.length,
      postedToday
    };
  }
}
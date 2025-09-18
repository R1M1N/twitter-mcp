import { TwitterApi } from 'twitter-api-v2';
import type { TweetV2PostTweetResult, UserV2 } from 'twitter-api-v2';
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
    } catch (error: any) {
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
    } catch (error: any) {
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

      return tweets.data.data || [];
    } catch (error: any) {
      throw new Error(`Tweet search failed: ${error.message}`);
    }
  }

  async getUserProfile(username: string): Promise<UserV2> {
    try {
      const user = await this.readOnlyClient.v2.userByUsername(username, {
        'user.fields': ['description', 'public_metrics', 'profile_image_url', 'verified']
      });
      
      return user.data;
    } catch (error: any) {
      throw new Error(`User profile retrieval failed: ${error.message}`);
    }
  }

  async likeTweet(tweetId: string): Promise<void> {
    try {
      await this.client.v2.like((await this.client.v2.me()).data.id, tweetId);
    } catch (error: any) {
      throw new Error(`Tweet like failed: ${error.message}`);
    }
  }

  async retweet(tweetId: string): Promise<void> {
    try {
      await this.client.v2.retweet((await this.client.v2.me()).data.id, tweetId);
    } catch (error: any) {
      throw new Error(`Retweet failed: ${error.message}`);
    }
  }

  async deleteTweet(tweetId: string): Promise<void> {
    try {
      await this.client.v2.deleteTweet(tweetId);
    } catch (error: any) {
      throw new Error(`Tweet deletion failed: ${error.message}`);
    }
  }

  async followUser(userId: string): Promise<void> {
    try {
      await this.client.v2.follow((await this.client.v2.me()).data.id, userId);
    } catch (error: any) {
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
    } catch (error: any) {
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
    } catch (error: any) {
      console.error(`Analytics retrieval failed: ${error.message}`);
      return {};
    }
  }
}
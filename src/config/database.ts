import { Database, open } from 'sqlite';
import sqlite3 from 'sqlite3';
import { promises as fs } from 'fs';

export interface ScheduledTweet {
  id: string;
  content: string;
  media_urls?: string | null;
  scheduled_time: string;
  status: 'pending' | 'approved' | 'posted' | 'failed' | 'deleted';
  created_at: string;
  posted_at?: string | null;
  tweet_id?: string | null;
}

export interface OmitScheduledTweet extends Omit<ScheduledTweet, 'created_at'> {}

export class DatabaseHelper {
  private static db: Database | null = null;

  static async initialize(): Promise<void> {
    try {
      // Check if database file exists, create if it doesn't
      try {
        await fs.access('./tweets.db');
      } catch (e) {
        // File doesn't exist, will be created by sqlite
      }

      this.db = await open({
        filename: './tweets.db',
        driver: sqlite3.Database
      });

      // Create scheduled_tweets table
      if (this.db) {
        await this.db.exec(`
          CREATE TABLE IF NOT EXISTS scheduled_tweets (
            id TEXT PRIMARY KEY,
            content TEXT NOT NULL,
            media_urls TEXT,
            scheduled_time TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            posted_at TEXT,
            tweet_id TEXT
          )
        `);
      }

      console.log('🗄️ Database initialized successfully');
    } catch (error: any) {
      console.error('Database initialization failed:', error);
      throw error;
    }
  }

  static async insertScheduledTweet(tweet: OmitScheduledTweet): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const { id, content, media_urls, scheduled_time, status } = tweet;
    
    await this.db.run(
      `INSERT INTO scheduled_tweets (id, content, media_urls, scheduled_time, status)
       VALUES (?, ?, ?, ?, ?)`,
      [id, content, media_urls, scheduled_time, status]
    );
  }

  static async updateScheduledTweet(id: string, updates: Partial<OmitScheduledTweet>): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
    const values = Object.values(updates);
    
    await this.db.run(
      `UPDATE scheduled_tweets SET ${fields} WHERE id = ?`,
      [...values, id]
    );
  }

  static async getScheduledTweets(status?: string): Promise<ScheduledTweet[]> {
    if (!this.db) throw new Error('Database not initialized');

    let query = 'SELECT * FROM scheduled_tweets';
    const params: any[] = [];

    if (status) {
      query += ' WHERE status = ?';
      params.push(status);
    }

    query += ' ORDER BY scheduled_time ASC';

    return await this.db.all(query, params) as ScheduledTweet[];
  }

  static async getScheduledTweet(id: string): Promise<ScheduledTweet | null> {
    if (!this.db) throw new Error('Database not initialized');

    const tweet = await this.db.get(
      'SELECT * FROM scheduled_tweets WHERE id = ?',
      [id]
    ) as ScheduledTweet | undefined;

    return tweet || null;
  }

  static async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      this.db = null;
    }
  }
}

// Export a convenience function for initialization
export async function initDatabase(): Promise<void> {
  await DatabaseHelper.initialize();
}
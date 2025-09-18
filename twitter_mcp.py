import os
import asyncio
import schedule
import time
import threading
import uuid
from datetime import datetime
from mcp.server import Server
from mcp.server.stdio import stdio_server
import tweepy
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

class TwitterScheduler:
    def __init__(self):
        self.client = tweepy.Client(
            consumer_key=os.getenv("TWITTER_API_KEY"),
            consumer_secret=os.getenv("TWITTER_API_SECRET"),
            access_token=os.getenv("TWITTER_ACCESS_TOKEN"),
            access_token_secret=os.getenv("TWITTER_ACCESS_TOKEN_SECRET")
        )
        
        self.api = tweepy.API(
            tweepy.OAuth1UserHandler(
                os.getenv("TWITTER_API_KEY"),
                os.getenv("TWITTER_API_SECRET"),
                os.getenv("TWITTER_ACCESS_TOKEN"),
                os.getenv("TWITTER_ACCESS_TOKEN_SECRET")
            )
        )
        
        self.scheduled_tweets = {}
        self.scheduler_thread = None
        self.running = False
        
    def start_scheduler(self):
        """Start the background scheduler"""
        if not self.running:
            self.running = True
            self.scheduler_thread = threading.Thread(target=self.run_scheduler)
            self.scheduler_thread.daemon = True
            self.scheduler_thread.start()
            print("Twitter scheduler started")
    
    def run_scheduler(self):
        """Run the scheduler in a background thread"""
        while self.running:
            schedule.run_pending()
            time.sleep(60)  # Check every minute
    
    def stop_scheduler(self):
        """Stop the scheduler"""
        self.running = False
        if self.scheduler_thread:
            self.scheduler_thread.join()
    
    def schedule_tweet(self, text, schedule_time="22:45", image_path=None):
        """Schedule a tweet for a specific time"""
        tweet_id = str(uuid.uuid4())
        
        def post_tweet():
            try:
                if image_path:
                    # Upload image
                    media = self.api.media_upload(filename=image_path)
                    # Create tweet with media
                    response = self.client.create_tweet(
                        text=text,
                        media_ids=[media.media_id]
                    )
                else:
                    # Create text-only tweet
                    response = self.client.create_tweet(text=text)
                
                print(f"Tweet posted successfully! ID: {response.data['id']}")
                # Remove from scheduled tweets
                if tweet_id in self.scheduled_tweets:
                    del self.scheduled_tweets[tweet_id]
            except Exception as e:
                print(f"Error posting scheduled tweet: {e}")
        
        # Schedule the tweet
        schedule.every().day.at(schedule_time).do(post_tweet).tag(tweet_id)
        
        # Store the scheduled tweet info
        self.scheduled_tweets[tweet_id] = {
            'text': text,
            'schedule_time': schedule_time,
            'image_path': image_path,
            'created_at': datetime.now().isoformat()
        }
        
        return tweet_id
    
    def post_immediately(self, text, image_path=None):
        """Post a tweet immediately"""
        try:
            if image_path:
                # Upload image
                media = self.api.media_upload(filename=image_path)
                # Create tweet with media
                response = self.client.create_tweet(
                    text=text,
                    media_ids=[media.media_id]
                )
            else:
                # Create text-only tweet
                response = self.client.create_tweet(text=text)
            
            return {
                'success': True,
                'tweet_id': response.data['id'],
                'message': 'Tweet posted successfully'
            }
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Failed to post tweet'
            }
    
    def list_scheduled_tweets(self):
        """List all scheduled tweets"""
        return {
            'scheduled_tweets': self.scheduled_tweets,
            'count': len(self.scheduled_tweets)
        }
    
    def cancel_scheduled_tweet(self, tweet_id):
        """Cancel a scheduled tweet"""
        if tweet_id in self.scheduled_tweets:
            # Remove from schedule
            schedule.clear(tweet_id)
            # Remove from our dictionary
            del self.scheduled_tweets[tweet_id]
            return {
                'success': True,
                'message': f'Scheduled tweet {tweet_id} cancelled'
            }
        else:
            return {
                'success': False,
                'message': f'Scheduled tweet {tweet_id} not found'
            }

# Initialize the Twitter scheduler
twitter_scheduler = TwitterScheduler()

# Create MCP server
server = Server("twitter-mcp")

@server.list_tools()
async def list_tools():
    return [
        {
            "name": "post_tweet",
            "description": "Post a tweet immediately",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "text": {"type": "string", "description": "Tweet text (max 280 characters)"},
                    "image_path": {"type": "string", "description": "Optional path to image file"}
                },
                "required": ["text"]
            }
        },
        {
            "name": "schedule_tweet",
            "description": "Schedule a tweet for 10:45 PM daily",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "text": {"type": "string", "description": "Tweet text (max 280 characters)"},
                    "image_path": {"type": "string", "description": "Optional path to image file"},
                    "schedule_time": {"type": "string", "description": "Time in 24-hour format (default: 22:45)"}
                },
                "required": ["text"]
            }
        },
        {
            "name": "list_scheduled_tweets",
            "description": "List all scheduled tweets",
            "inputSchema": {
                "type": "object",
                "properties": {},
                "required": []
            }
        },
        {
            "name": "cancel_scheduled_tweet",
            "description": "Cancel a scheduled tweet",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "tweet_id": {"type": "string", "description": "ID of the scheduled tweet to cancel"}
                },
                "required": ["tweet_id"]
            }
        }
    ]

@server.call_tool()
async def call_tool(name, arguments):
    if name == "post_tweet":
        result = twitter_scheduler.post_immediately(
            arguments["text"],
            arguments.get("image_path")
        )
        return result
    
    elif name == "schedule_tweet":
        schedule_time = arguments.get("schedule_time", "22:45")
        tweet_id = twitter_scheduler.schedule_tweet(
            arguments["text"],
            schedule_time,
            arguments.get("image_path")
        )
        return {
            'success': True,
            'tweet_id': tweet_id,
            'schedule_time': schedule_time,
            'message': f'Tweet scheduled for {schedule_time}'
        }
    
    elif name == "list_scheduled_tweets":
        return twitter_scheduler.list_scheduled_tweets()
    
    elif name == "cancel_scheduled_tweet":
        return twitter_scheduler.cancel_scheduled_tweet(arguments["tweet_id"])
    
    else:
        raise ValueError(f"Unknown tool: {name}")

async def main():
    # Start the Twitter scheduler
    twitter_scheduler.start_scheduler()
    
    # Run the MCP server
    async with stdio_server() as (read_stream, write_stream):
        await server.run(
            read_stream,
            write_stream,
            server.create_initialization_options()
        )

if __name__ == "__main__":
    asyncio.run(main())
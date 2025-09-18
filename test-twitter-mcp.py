import asyncio
import json
from twitter_mcp import twitter_scheduler

async def test_twitter_mcp():
    """Test the Twitter MCP functionality"""
    print("Testing Twitter MCP Server...")
    
    # Test immediate posting
    print("\n1. Testing immediate tweet posting...")
    result = twitter_scheduler.post_immediately("Testing Twitter MCP server! 🚀")
    print(json.dumps(result, indent=2))
    
    # Test scheduling
    print("\n2. Testing tweet scheduling...")
    tweet_id = twitter_scheduler.schedule_tweet(
        "This is a scheduled tweet from MCP! 📅 #Automation",
        "22:45"
    )
    print(f"Scheduled tweet ID: {tweet_id}")
    
    # Test listing scheduled tweets
    print("\n3. Testing listing scheduled tweets...")
    scheduled = twitter_scheduler.list_scheduled_tweets()
    print(json.dumps(scheduled, indent=2))
    
    # Test cancelling a scheduled tweet
    print("\n4. Testing cancelling a scheduled tweet...")
    cancel_result = twitter_scheduler.cancel_scheduled_tweet(tweet_id)
    print(json.dumps(cancel_result, indent=2))
    
    # Verify cancellation
    print("\n5. Verifying cancellation...")
    scheduled_after = twitter_scheduler.list_scheduled_tweets()
    print(json.dumps(scheduled_after, indent=2))

if __name__ == "__main__":
    asyncio.run(test_twitter_mcp())
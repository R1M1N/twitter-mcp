#!/usr/bin/env tsx
import 'dotenv/config';
import { TwitterApi } from 'twitter-api-v2';

import type { UserV2 } from 'twitter-api-v2';
async function validateTwitterCredentials() {
  console.log('🔍 Validating Twitter API credentials...\n');

  const {
    TWITTER_API_KEY: appKey,
    TWITTER_API_SECRET: appSecret,
    TWITTER_ACCESS_TOKEN: accessToken,
    TWITTER_ACCESS_TOKEN_SECRET: accessSecret,
    TWITTER_BEARER_TOKEN: bearerToken,
  } = process.env;

  // ✅ Check if env vars are loaded
  console.log('1. Checking environment variables...');
  const missing: string[] = [];
  if (!appKey) missing.push('TWITTER_API_KEY');
  if (!appSecret) missing.push('TWITTER_API_SECRET');
  if (!accessToken) missing.push('TWITTER_ACCESS_TOKEN');
  if (!accessSecret) missing.push('TWITTER_ACCESS_TOKEN_SECRET');

  if (missing.length > 0) {
    console.error('❌ MISSING ENV VARS:', missing.join(', '));
    console.error('➡️  Make sure they are set in .env file in PROJECT ROOT');
    process.exit(1);
  } else {
    console.log('✅ All required Twitter API env vars are set');
  }

  // ✅ Test main client
  console.log('\n2. Testing OAuth 1.0a Client (Read+Write)...');
  try {
    const client = new TwitterApi({
  appKey: process.env.TWITTER_API_KEY!,
  appSecret: process.env.TWITTER_API_SECRET!,
  accessToken: process.env.TWITTER_ACCESS_TOKEN!,
  accessSecret: process.env.TWITTER_ACCESS_TOKEN_SECRET!,
})

    const me = await client.v2.me();
    console.log(`✅ Authenticated as: @${me.data.username}`);
    console.log(`   User ID: ${me.data.id}`);
    console.log(`   Name: ${me.data.name}`);
    console.log(`   Followers: ${me.data.public_metrics?.followers_count || 'N/A'}`);
  } catch (error: any) {
    console.error('❌ OAuth 1.0a Client FAILED:', error.message);
    process.exit(1);
  }

  // ✅ Test bearer token (optional)
  if (bearerToken) {
    console.log('\n3. Testing Bearer Token Client (Read-Only)...');
    try {
      const readOnlyClient = new TwitterApi(bearerToken);
      const tweet = await readOnlyClient.v2.singleTweet('1234567890'); // dummy ID
      if (tweet.errors?.[0]?.title === 'Not Found Error') {
        console.log('✅ Bearer token works (got expected 404 on dummy tweet)');
      } else if (tweet.data) {
        console.log('✅ Bearer token works (got real tweet data)');
      } else {
        console.log('⚠️ Bearer token returned unexpected response, but no auth error');
      }
    } catch (error: any) {
      if (error?.code === 401 || error?.message?.includes('Unauthorized')) {
        console.error('❌ Bearer token is INVALID:', error.message);
        process.exit(1);
      } else {
        console.log('✅ Bearer token test passed (non-auth error is expected)');
      }
    }
  } else {
    console.log('\n3. Skipping Bearer Token test (not provided)');
  }

  console.log('\n🎉 ALL TESTS PASSED! Twitter credentials are valid.');
  process.exit(0);
}

validateTwitterCredentials().catch((error) => {
  console.error('🚨 Unexpected error:', error);
  process.exit(1);
});
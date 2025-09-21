#!/usr/bin/env node

// ✅ MAP GENERIC ENV VARS → TWITTER-SPECIFIC ONES
if (process.env.API_KEY) process.env.TWITTER_API_KEY = process.env.API_KEY;
if (process.env.API_SECRET_KEY) process.env.TWITTER_API_SECRET = process.env.API_SECRET_KEY;
if (process.env.ACCESS_TOKEN) process.env.TWITTER_ACCESS_TOKEN = process.env.ACCESS_TOKEN;
if (process.env.ACCESS_TOKEN_SECRET) process.env.TWITTER_ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET;

// ✅ START MAIN SERVER
import('../index.js').catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
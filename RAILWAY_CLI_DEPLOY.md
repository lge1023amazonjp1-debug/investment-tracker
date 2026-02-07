# Railway Deployment Guide for Investment Tracker (No GitHub Required)

This guide explains how to deploy the Investment Tracker backend to Railway with a Neon PostgreSQL database using Railway CLI - no GitHub required!

## Architecture Overview

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   Vercel        │         │    Railway       │         │     Neon        │
│   Frontend      │────────▶│   Backend API    │────────▶│   PostgreSQL    │
│   (Vite + React)│         │   (Express)      │         │   (Database)    │
└─────────────────┘         └──────────────────┘         └─────────────────┘
```

## Prerequisites

1. **Neon Account** - Sign up at [neon.tech](https://neon.tech) (free)
2. **Railway Account** - Sign up at [railway.app](https://railway.app) (free)
3. **Node.js** - Already installed

---

## Step 1: Set Up Neon PostgreSQL Database

### 1.1 Create Neon Account
1. Go to https://neon.tech
2. Click "Sign Up" → "Sign up with Email" (or GitHub)
3. Verify your email

### 1.2 Create New Project
1. Click "New Project"
2. Name: `investment-tracker`
3. Region: `Asia Pacific (Tokyo)` or `US East`
4. Click "Create Project"

### 1.3 Get Connection String
1. Once created, click "Connection Details"
2. Copy the full connection string:
   ```
   postgres://user:password@ep-xxx.us-east-1.aws.neon.tech/investment_tracker?sslmode=require
   ```
3. **Save this somewhere safe!**

### 1.4 Initialize Database Schema
1. In Neon dashboard, click "Query"
2. Copy contents from `scripts/setup-postgres.sql`
3. Click "Run" to create all tables

---

## Step 2: Install Railway CLI

```bash
# Install Railway CLI globally
npm install -g @railway/cli

# Login (opens browser)
railway login

# Follow the login flow in browser
```

---

## Step 3: Deploy Backend to Railway

### 3.1 Navigate to project
```bash
cd /Users/lance/clawd/investment-tracker
```

### 3.2 Initialize Railway Project
```bash
# Create new Railway project
railway init

# Follow prompts:
# - Select "Empty Project" or create from current directory
# - Give it a name: investment-tracker
```

### 3.3 Set Environment Variables
```bash
# Set DATABASE_URL (from Step 1.3)
railway variables set DATABASE_URL="postgres://user:password@ep-xxx.us-east-1.aws.neon.tech/investment_tracker?sslmode=require"

# Set PORT (Railway will override this, but good to have)
railway variables set PORT=3001

# Set NODE_ENV
railway variables set NODE_ENV=production
```

### 3.4 Deploy
```bash
# Deploy to Railway
railway up

# This will:
# 1. Upload your project files
# 2. Install dependencies
# 3. Build and start the server
# 4. Give you a URL like: https://investment-tracker.up.railway.app
```

### 3.5 Verify Deployment
```bash
# Check health
curl https://your-app.up.railway.app/health

# Should return: {"status":"ok"}
```

**Note your Railway backend URL!** You'll need it for Step 4.

---

## Step 4: Update Vercel Frontend

### 4.1 Add Environment Variable to Vercel
1. Go to https://vercel.com/dashboard
2. Select your investment-tracker project
3. Click "Settings" → "Environment Variables"
4. Add:
   ```
   Name: VITE_API_URL
   Value: https://your-railway-app.up.railway.app
   Environment: Production
   ```
5. Click "Save"
6. Go to "Deployments"
7. Click "..." → "Redeploy" on the latest deployment

### 4.2 Test Frontend
1. Visit your Vercel frontend URL
2. Try creating an account
3. Verify data saves to Neon PostgreSQL

---

## Managing Your Deployment

### View Logs
```bash
railway logs
```

### Open Dashboard
```bash
railway open
```

### Check Status
```bash
railway status
```

### Update Environment Variables
```bash
railway variables set NEW_VAR=value
railway up
```

### Delete Project (if needed)
```bash
railway delete
# Or delete from Railway dashboard
```

---

## Free Tier Limits

### Railway Free Tier
- **$5 credit per month**
- 500 hours execution time
- App suspends after 5 min inactivity (starts on first request)
- First request after idle: 10-30 seconds

### Neon Free Tier
- **10 GB storage**
- 100 projects
- Suspends after 7 days inactivity (wake on connection)
- Perfect for personal use

---

## Troubleshooting

### "DATABASE_URL not set" Error
```bash
# Check variables
railway variables

# Re-add if missing
railway variables set DATABASE_URL="your-connection-string"
railway up
```

### Connection Refused to Neon
1. Check Neon dashboard → Connection Details
2. Verify connection string is correct
3. Ensure `sslmode=require` is included

### Frontend Can't Reach Backend
1. Verify `VITE_API_URL` is set in Vercel
2. Check browser console for CORS errors
3. Test backend directly: `https://your-app.up.railway.app/api/accounts`

### Slow First Request (Normal)
Railway and Neon both suspend after inactivity. First request after idle takes 10-30 seconds to wake up services. This is normal for free tier.

---

## Quick Reference

| Command | Purpose |
|---------|---------|
| `railway login` | Login to Railway |
| `railway init` | Create new project |
| `railway variables set KEY=value` | Set environment variable |
| `railway up` | Deploy/update |
| `railway logs` | View logs |
| `railway open` | Open dashboard |
| `railway status` | Check status |
| `railway delete` | Delete project |

---

## Cost Summary (100% Free)

| Service | Cost | Notes |
|---------|------|-------|
| Vercel Frontend | Free | Hobby tier |
| Railway Backend | Free | $5 credit/month |
| Neon Database | Free | 10GB storage |
| **Total** | **Free** | For personal use |

---

## Support

- Railway docs: https://docs.railway.app
- Neon docs: https://neon.tech/docs
- Common issues: Check "Troubleshooting" section above

# Railway Deployment Guide for Investment Tracker

This guide explains how to deploy the Investment Tracker backend to Railway with a Neon PostgreSQL database.

## Architecture Overview

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   Vercel        │         │    Railway       │         │     Neon        │
│   Frontend      │────────▶│   Backend API    │────────▶│   PostgreSQL    │
│   (Vite + React)│         │   (Express)      │         │   (Database)    │
└─────────────────┘         └──────────────────┘         └─────────────────┘
```

## Prerequisites

1. **GitHub Account** - Your code must be in a GitHub repository
2. **Railway Account** - Sign up at [railway.app](https://railway.app)
3. **Neon Account** - Sign up at [neon.tech](https://neon.tech)

## Step 1: Set Up Neon PostgreSQL Database

### 1.1 Create Neon Account
1. Go to [neon.tech](https://neon.tech) and sign up
2. Sign in with your GitHub account

### 1.2 Create New Project
1. Click "New Project"
2. Enter a name: `investment-tracker`
3. Select a region closest to your users (e.g., `US East (N. Virginia)`)
4. Click "Create Project"

### 1.3 Get Connection String
1. Once created, go to "Connection Details"
2. Copy the "Connection String" - it looks like:
   ```
   postgres://user:password@ep-xxx.us-east-1.aws.neon.tech/investment_tracker?sslmode=require
   ```
3. **Save this** - you'll need it for Railway

### 1.4 Initialize Database Schema
You can run the SQL schema in Neon Console:

1. Go to "Query" in Neon dashboard
2. Copy the contents of `scripts/setup-postgres.sql`
3. Run the SQL to create all tables

## Step 2: Deploy Backend to Railway

### 2.1 Create Railway Account
1. Go to [railway.app](https://railway.app) and sign up
2. Sign in with your GitHub account

### 2.2 Create New Project
1. Click "New Project"
2. Select "Deploy from GitHub repo"
3. Choose your investment-tracker repository
4. Click "Deploy Now"

### 2.3 Configure Environment Variables
1. In your Railway project, go to "Variables" tab
2. Add the following variables:
   ```
   DATABASE_URL=postgres://user:password@ep-xxx.us-east-1.aws.neon.tech/investment_tracker?sslmode=require
   NODE_ENV=production
   PORT=3001
   ```
3. **Important**: Replace the `DATABASE_URL` with your actual Neon connection string

### 2.4 Deploy
1. Railway will automatically deploy when you push to GitHub
2. Wait for the build to complete (check "Deployments" tab)
3. Once deployed, you'll see a URL like: `https://your-app.up.railway.app`

### 2.5 Verify Backend Health
Visit: `https://your-app.up.railway.app/health`

You should see:
```json
{"status":"ok","timestamp":"2026-02-08T01:27:00.000Z"}
```

## Step 3: Update Frontend Configuration

### 3.1 Set Environment Variable for Production Build
In your Vercel frontend project:

1. Go to Vercel dashboard
2. Select your frontend project
3. Go to "Settings" → "Environment Variables"
4. Add:
   ```
   VITE_API_URL=https://your-railway-app.up.railway.app
   ```
5. Save and redeploy

### 3.2 Alternative: Update Code for Production
If you prefer to set the URL in code, create `.env.production`:
```bash
VITE_API_URL=https://your-railway-app.up.railway.app
```

Then rebuild and deploy.

## Step 4: Test the Complete Flow

### 4.1 Test Backend API
```bash
# Test accounts endpoint
curl https://your-app.up.railway.app/api/accounts

# Test health check
curl https://your-app.up.railway.app/health
```

### 4.2 Test Frontend
1. Visit your Vercel frontend URL
2. Create a new account
3. Add a currency account
4. Create a transaction
5. Verify data appears in the dashboard

### 4.3 Verify Data in Database
1. Go to Neon dashboard
2. Open "Query" editor
3. Run:
   ```sql
   SELECT * FROM accounts;
   SELECT * FROM transactions;
   ```
4. Verify your test data is present

## Free Tier Limits

### Railway Free Tier
- **$5 credit per month** (enough for small apps)
- 500 hours execution time
- 1GB storage
- 1GB bandwidth

### Neon Free Tier
- **10 GB storage**
- 100 projects
- 10 branches per project
- Automatic suspend after 7 days of inactivity (wake up on connection)

## Troubleshooting

### Backend Won't Start
1. Check "Logs" in Railway dashboard
2. Common issues:
   - Missing `DATABASE_URL` variable
   - Invalid connection string
   - Port already in use

### Database Connection Errors
1. Verify Neon connection string is correct
2. Check Neon IP allowlist (Railway IPs should be allowed by default)
3. Ensure `sslmode=require` is in the connection string

### Frontend Can't Reach Backend
1. Verify `VITE_API_URL` is set correctly in Vercel
2. Check browser console for CORS errors
3. Ensure Railway backend has CORS enabled

### Data Not Persisting
1. Neon suspends after 7 days of inactivity
2. First request after suspend may be slow
3. Check Neon dashboard for connection issues

## Deployment Commands (Optional)

If you prefer CLI deployment:

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Link project
railway link

# Set environment variable
railway variables set DATABASE_URL="postgres://..."

# Deploy
railway up

# View logs
railway logs
```

## Cost Summary (100% Free)

| Service | Cost | Notes |
|---------|------|-------|
| Vercel Frontend | Free | Hobby tier |
| Railway Backend | Free | $5 credit/month |
| Neon Database | Free | 10GB storage |
| **Total** | **Free** | For small projects |

## Next Steps

1. **Custom Domain**: Add custom domain in Railway settings
2. **CI/CD**: Configure automatic deployments on Git push
3. **Monitoring**: Set up Railway alerts
4. **Backups**: Enable Neon branch protection for backups

## Support

- Railway docs: https://docs.railway.app
- Neon docs: https://neon.tech/docs
- GitHub issues: Create issue in your repository

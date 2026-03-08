# Deployment Guide - Adaptive Learning Platform

## Zero-Code Deployment (7 Steps, 30 Minutes)

This guide uses completely free services. No credit cards needed for MVP.

### Step 1: GitHub Repository (2 min)

```bash
# Create GitHub repository
# Visit github.com → New repository
# Name: adaptive-learning-platform
# Clone to local:
git clone https://github.com/YOUR-USERNAME/adaptive-learning-platform
cd adaptive-learning-platform

# Initialize git (if local project)
git init
git add .
git commit -m "Initial commit: Core architecture"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/adaptive-learning-platform.git
git push -u origin main
```

### Step 2: Frontend Deployment - Vercel (5 min)

```
1. Visit: https://vercel.com
2. Sign up with GitHub
3. Click "New Project"
4. Select repository: adaptive-learning-platform
5. Framework Preset: Next.js
6. Root Directory: ./frontend
7. Environment Variables:
   - NEXT_PUBLIC_API_URL: (leave blank for now, update after backend)
   - NODE_ENV: production
8. Click "Deploy"
9. Wait for deployment (~2 min)
10. Note your Vercel domain (e.g., alp-platform.vercel.app)
```

**Frontend Live At:** https://alp-platform.vercel.app

### Step 3: Database - Supabase (5 min)

```
1. Visit: https://supabase.com
2. Sign up with GitHub
3. Create new project:
   - Name: adaptive-learning-db
   - Password: (save this securely)
   - Region: Choose closest to you
4. Wait for initialization (~1 min)
5. Go to "SQL Editor"
6. Create new query
7. Paste entire schema from backend/src/db/schema.ts
8. Run query
9. Verify tables created:
   - Select "Table Editor"
   - Should see all 16 tables
10. Get connection string:
    - Settings → Database → Connection String
    - Copy PostgreSQL connection string
```

**Database Ready:** Supabase PostgreSQL

### Step 4: Backend Deployment - Render (5 min)

```
1. Visit: https://render.com
2. Sign up with GitHub
3. Create new "Web Service"
4. Connect your GitHub repository
5. Configure:
   - Name: alp-platform-backend
   - Environment: Node
   - Build Command: npm install && npm run build
   - Start Command: npm start
   - Root Directory: ./backend
6. Add Environment Variables:
   - DATABASE_URL: [from Supabase Step 3]
   - JWT_SECRET: [generate random string]
   - GROQ_API_KEY: [get from groq.com after signup]
   - ANTHROPIC_API_KEY: [get from anthropic.com after signup]
   - NODE_ENV: production
   - PORT: 3001
   - CORS_ORIGIN: [your Vercel domain]
7. Click "Create Web Service"
8. Wait for deployment (~3-5 min)
9. Note your Render URL (e.g., alp-platform-backend.onrender.com)
```

**Backend Live At:** https://alp-platform-backend.onrender.com

### Step 5: Update Frontend Config (2 min)

```
1. In Vercel dashboard:
   - Go to your project settings
   - Environment Variables
   - Update: NEXT_PUBLIC_API_URL = https://alp-platform-backend.onrender.com
2. Redeploy:
   - Go to Deployments tab
   - Click the latest deployment → Redeploy
   - Wait ~1 min
```

### Step 6: Configure LLM APIs (5 min)

**Groq (Free forever):**
```
1. Visit: https://console.groq.com
2. Sign up (email only)
3. Go to API Keys
4. Create new key
5. Copy key
6. Add to Render environment variables: GROQ_API_KEY
7. Redeploy
```

**Anthropic (Free trial):**
```
1. Visit: https://console.anthropic.com
2. Sign up
3. Go to API Keys
4. Create new key (get free $5 credits)
5. Copy key
6. Add to Render environment variables: ANTHROPIC_API_KEY
7. Redeploy
```

**OpenAI (Optional):**
```
1. Skip for MVP (use Groq + Anthropic)
2. Add in Phase 2 if needed
```

### Step 7: Test All Roles (3 min)

```
1. Open frontend: https://alp-platform.vercel.app
2. Sign up as Admin:
   - Email: admin@test.com
   - Password: TestPass123!
   - Verify you can login
3. Sign up as Instructor:
   - Email: instructor@test.com
   - Verify you can login
4. Sign up as Learner:
   - Email: learner@test.com
   - Verify you can login
5. Check backend health:
   - Visit: https://alp-platform-backend.onrender.com/health
   - Should return: { status: 'ok', ... }
```

## ✅ Deployment Complete!

**Your Platform is Live:**
- Frontend: https://alp-platform.vercel.app
- Backend: https://alp-platform-backend.onrender.com
- Database: Supabase PostgreSQL

**Cost:**
- Frontend (Vercel): Free
- Backend (Render): Free (sleeps after 15 min, wakes on request)
- Database (Supabase): Free (500MB)
- LLM (Groq): Free
- LLM (Anthropic): Free trial ($5 credits)
- **Total: $0/month**

**Scaling Costs (at 10K+ learners):**
- Render backend: ~$10/month
- Supabase database: ~$25/month
- **Total: ~$35/month for 50K users**

## Local Development

If you want to run locally instead:

```bash
# Backend (Terminal 1)
cd backend
npm install
cp .env.example .env
# Edit .env with Supabase credentials and API keys
npm run dev
# Runs on http://localhost:3001

# Frontend (Terminal 2)
cd frontend
npm install
cp .env.example .env.local
# Edit .env.local with NEXT_PUBLIC_API_URL=http://localhost:3001
npm run dev
# Runs on http://localhost:3000
```

## Troubleshooting

**Backend won't start:**
- Check DATABASE_URL in Render environment variables
- Verify Supabase connection string is correct
- Check logs in Render dashboard

**Frontend shows API errors:**
- Verify NEXT_PUBLIC_API_URL is correct in Vercel
- Check browser console for exact error
- Verify backend is running (visit /health endpoint)

**LLM requests fail:**
- Verify API keys in Render environment variables
- Check Groq API key is active (may need to regenerate)
- Check Anthropic account has credits remaining

**Database connection fails:**
- Test connection string locally first
- Verify Supabase project is running
- Check IP whitelist (Supabase allows all by default)

## Next Steps

1. **Create test curriculum:**
   - Admin uploads sample PDF
   - System generates 360+ content variants
   - Verify content in admin panel

2. **Test learner journey:**
   - Instructor creates classroom
   - Learner enrolls via code
   - Learner sees first concept with avatar
   - Learner responds to quiz
   - System adapts next content

3. **Verify Bloom's adaptation:**
   - Learner completes 3+ quizzes at Bloom level 1
   - System should recommend advancing to level 2
   - Instructor can override if needed

## Maintenance

**Weekly:**
- Monitor Render logs for errors
- Check Supabase storage usage
- Verify Groq/Anthropic API quotas

**Monthly:**
- Archive old behavioral events
- Review analytics cache
- Update LLM costs

**Quarterly:**
- Update dependencies
- Security audit
- Performance optimization

---

**Status:** Ready for Production  
**Last Updated:** March 7, 2026

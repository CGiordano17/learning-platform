# Quick Start Guide

## Local Development Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 15+ (local) OR Supabase account (free)
- Git

### Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit .env with your settings:
# - DATABASE_URL: Your PostgreSQL connection string
# - JWT_SECRET: Generate a random secret
# - GROQ_API_KEY: Get from https://console.groq.com
# - ANTHROPIC_API_KEY: Get from https://console.anthropic.com

# Start development server
npm run dev

# Server will run on http://localhost:3001
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create environment file
cp .env.example .env.local

# Edit .env.local:
NEXT_PUBLIC_API_URL=http://localhost:3001

# Start development server
npm run dev

# Frontend will run on http://localhost:3000
```

### Test the Platform

1. **Open frontend:** http://localhost:3000
2. **Sign up** with test account
3. **Choose your role:**
   - Learner: Join a classroom
   - Instructor: Create a classroom
   - Admin: Upload a curriculum
   - Employer: View employee progress

## Database Setup (Local PostgreSQL)

```bash
# Create database
createdb adaptive_learning_db

# Update .env with:
DATABASE_URL=postgresql://localhost:5432/adaptive_learning_db

# Connect and run schema:
psql adaptive_learning_db < backend/src/db/schema.ts
# (Or paste the SQL from schema.ts manually)
```

## Free-Tier Deployment (Production)

Follow the DEPLOYMENT.md guide for:
- Vercel (frontend)
- Supabase (database)
- Render (backend)
- LLM API configuration

Takes ~30 minutes total.

## File Structure

```
backend/src/
├── index.ts                 # Express server
├── controllers/             # Business logic (5 files)
├── routes/                  # API endpoints (5 files)
├── services/               # Core algorithms (2 files)
├── db/                     # Database layer
├── middleware/             # Auth, errors, logging
├── types/                  # TypeScript definitions
└── utils/                  # Utilities

frontend/src/
├── pages/                  # Next.js pages
│   ├── index.tsx          # Home page
│   └── auth/              # Login/signup
└── services/
    └── apiClient.ts       # API integration
```

## API Testing

All endpoints are documented in the controllers. Try with curl:

```bash
# Sign up
curl -X POST http://localhost:3001/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPass123!",
    "full_name": "Test User"
  }'

# Login
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPass123!"
  }'
```

## Next Steps

1. **Customize frontend UI** - Add more pages and components
2. **Test all roles** - Admin, instructor, learner, employer
3. **Set up LLM keys** - Groq and Claude API keys required
4. **Deploy to production** - Follow DEPLOYMENT.md
5. **Iterate and improve** - Based on user feedback

## Troubleshooting

**Backend won't start:**
- Check DATABASE_URL in .env
- Verify PostgreSQL is running
- Check port 3001 is available

**Frontend can't connect to API:**
- Verify NEXT_PUBLIC_API_URL in .env.local
- Check backend is running
- Look at browser console for errors

**LLM requests failing:**
- Verify API keys in backend .env
- Check Groq/Anthropic accounts are active
- Review backend logs for error details

## Support

- Architecture: See Comprehensive_Technical_Architecture_Spec.md
- Deployment: See DEPLOYMENT.md
- API Docs: Check backend/src/routes/ files
- Learning Science: See LearningScience_KnowledgeBase.md

---

**Ready to build?** Start with `npm install` in both backend and frontend!

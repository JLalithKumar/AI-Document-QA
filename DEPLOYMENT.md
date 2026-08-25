# Deployment Guide & API Cost Safeguards (`ai-docqa-mern`)

This guide details step-by-step instructions for deploying the **AI Document QA MERN App** to **Render** (Backend) and **Vercel** (Frontend), along with critical API cost warnings and recommended safeguards before going public.

---

## 📋 Environment Variable Checklist

### Backend Deployment (Render)
Configure these environment variables in your Render Web Service dashboard under **Settings -> Environment Variables**:

| Variable Name | Required | Example Value | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | `production` | Environment mode |
| `PORT` | Yes | `5000` | Port for Express server |
| `MONGODB_URI` | Yes | `mongodb+srv://user:pass@cluster.mongodb.net/ai-docqa-mern` | Atlas MongoDB connection string |
| `JWT_SECRET` | Yes | `e.g. 64-char-random-string` | Secret key for signing JWT tokens |
| `OPENAI_API_KEY` | Yes | `sk-proj-...` | OpenAI API key for `text-embedding-3-small` |
| `ANTHROPIC_API_KEY` | Yes | `sk-ant-...` | Anthropic API key for Claude streaming |

### Frontend Deployment (Vercel)
Configure this environment variable in your Vercel Project dashboard under **Project Settings -> Environment Variables**:

| Variable Name | Required | Example Value | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Yes | `https://ai-docqa-backend.onrender.com/api` | Full URL of deployed Render Express API |

---

## 🚀 Deployment Instructions

### 1. Deploying Backend to Render
1. Push your code repository to GitHub/GitLab.
2. Go to **[Render Dashboard](https://dashboard.render.com/)** and click **New + -> Web Service**.
3. Connect your repository and set:
   - **Root Directory**: `backend`
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
4. Add all Backend Environment Variables listed in the checklist above.
5. Click **Create Web Service**.

### 2. Deploying Frontend to Vercel
1. Go to **[Vercel Dashboard](https://vercel.com/)** and click **Add New -> Project**.
2. Import your GitHub repository and select the `frontend` folder as the **Root Directory**.
3. Set Framework Preset: **Vite**.
4. Add `VITE_API_BASE_URL` pointing to your deployed Render URL.
5. Click **Deploy**.

---

## ⚠️ CRITICAL API COST WARNINGS & SAFEGUARDS

> [!CAUTION]
> **API Cost Risk Alert**: Deploying a RAG application publicly without safeguards can lead to unexpected API bills if users upload huge PDFs or spam chat queries!

### API Pricing Breakdown
1. **OpenAI Embeddings (`text-embedding-3-small`)**:
   - Costs ~$0.00002 per 1,000 tokens ($0.02 per 1M tokens).
   - While inexpensive, indexing a 500-page document (~200,000 tokens) consumes embeddings API credits.
2. **Anthropic Claude API (`claude-3-5-sonnet`)**:
   - Input: ~$3.00 per 1M tokens | Output: ~$15.00 per 1M tokens.
   - Every chat question sends all top 5 retrieved context chunks (~2,500 tokens) plus conversation history to Claude.

---

### 🛡 Recommended Production Safeguards

Before opening your application to public users, implement the following safeguards:

#### 1. Rate Limiting per User & IP
Install `express-rate-limit` on the backend to prevent query spam:
```bash
npm install express-rate-limit
```
Apply limits on upload & chat message endpoints:
```javascript
const rateLimit = require('express-rate-limit');

const chatLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30, // Limit each user/IP to 30 questions per hour
  message: { message: 'Too many chat requests. Please try again in an hour.' }
});

app.use('/api/chat/sessions/:id/message', chatLimiter);
```

#### 2. Max Upload File Size & Page Cap
- Hard limit PDF upload size to **20MB** (already enforced in [`uploadMiddleware.js`](file:///c:/Users/lalit/.gemini/antigravity-ide/scratch/ai-docqa-mern/backend/middleware/uploadMiddleware.js)).
- Reject documents with more than 50 pages during PDF parsing:
```javascript
if (pdfData.numpages > 50) {
  throw new Error('Document exceeds maximum limit of 50 pages.');
}
```

#### 3. Max Documents per User
Prevent users from uploading infinite documents by enforcing a quota per user in `documentController.js`:
```javascript
const existingDocCount = await Document.countDocuments({ user: req.user._id });
if (existingDocCount >= 5) {
  return res.status(400).json({ message: 'Maximum limit of 5 uploaded documents reached. Please delete an existing document.' });
}
```

#### 4. Context History Truncation
Keep conversation history window bounded to the last **4 to 6 messages** (already enforced in [`llmService.js`](file:///c:/Users/lalit/.gemini/antigravity-ide/scratch/ai-docqa-mern/backend/services/llmService.js)) to avoid inflating prompt size.

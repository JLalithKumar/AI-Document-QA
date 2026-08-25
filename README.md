# AI Document QA MERN App (`ai-docqa-mern`)

A full-stack MERN application featuring a Retrieval-Augmented Generation (RAG) AI layer. Users can upload PDF documents, automatically index sentence-aware text chunks into 1536-dimensional vector embeddings, and engage in real-time streaming AI chats grounded strictly in their documents with page-level source citations.

---

## 🌟 Key Features

- **Document Ingestion Pipeline**: Upload PDF files with `multer` -> extract text via `pdf-parse` -> recursive sentence-aware text chunker (~500 tokens with ~50 token overlap) -> generate 1536-dim vector embeddings with OpenAI `text-embedding-3-small` -> store in MongoDB `Chunk` collection.
- **MongoDB Atlas Vector Search**: Fast cosine similarity vector retrieval with tenant data isolation pre-filtering by `user` ID (and optional `document` ID).
- **Grounded LLM Streaming**: Real-time token streaming using Server-Sent Events (SSE) powered by Anthropic's Claude API (`claude-3-5-sonnet-20241022`).
- **Source Citations**: Every AI response includes clickable, expandable source citation drawers showing exact document page numbers (`[Page X]`) and text snippets.
- **Dual Chat Scope Modes**: Switch seamlessly between **"Chat across all documents"** and **"Single Document Chat"**.
- **Tenant Isolation & Security**: JWT authentication with `bcryptjs` password hashing; vector search queries and document access are strictly scoped to the authenticated user.
- **Modern Glassmorphism UI**: Built with React, Vite, Redux Toolkit, TailwindCSS, and Lucide Icons.

---

## 🏗 Tech Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React (Vite), React Router v6, Redux Toolkit, TailwindCSS, Axios, Lucide Icons |
| **Backend** | Node.js, Express.js, Multer, `pdf-parse` |
| **Database & Vector Store** | MongoDB Atlas, Mongoose (`User`, `Document`, `Chunk`, `ChatSession`) |
| **Vector Index** | MongoDB Atlas Vector Search (`vector_index`, 1536 dims, cosine similarity) |
| **Embeddings Model** | OpenAI `text-embedding-3-small` (1536 dimensions) |
| **LLM Model** | Anthropic Claude API (`@anthropic-ai/sdk`), streaming via SSE |
| **Authentication** | JWT (JSON Web Tokens) + `bcryptjs` |

---

## 📁 Directory Structure

```text
ai-docqa-mern/
├── backend/
│   ├── config/             # db.js, anthropic.js, embeddings.js
│   ├── controllers/        # authController.js, documentController.js, chatController.js
│   ├── models/             # User.js, Document.js, Chunk.js, ChatSession.js
│   ├── routes/             # authRoutes.js, documentRoutes.js, chatRoutes.js
│   ├── middleware/         # authMiddleware.js, errorHandler.js, uploadMiddleware.js
│   ├── services/           # chunker.js, embeddingService.js, retrievalService.js, llmService.js
│   ├── utils/              # generateToken.js
│   ├── server.js           # Server entrypoint
│   ├── test_phase1.js      # Auth verification runner
│   ├── test_chunker.js     # Chunker unit test runner
│   ├── test_phase2.js      # Chunk schema verification runner
│   ├── test_retrieval.js   # Vector retrieval quality runner
│   ├── test_phase4.js      # SSE streaming verification runner
│   └── .env.example
│
└── frontend/
    ├── src/
    │   ├── components/     # Navbar, DocumentCard, ChatWindow, MessageBubble, SourceCitation, UploadDropzone, Loader, ProtectedRoute
    │   ├── pages/          # Login.jsx, Register.jsx, Dashboard.jsx, ChatPage.jsx
    │   ├── redux/          # store.js, slices/authSlice.js, slices/documentSlice.js, slices/chatSlice.js
    │   ├── services/       # api.js (Axios instance with JWT interceptor)
    │   ├── App.jsx
    │   └── main.jsx
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    └── package.json
```

---

## ⚡ MongoDB Atlas Vector Search Index Setup

Follow these exact steps in your MongoDB Atlas Console to set up the Vector Search Index on your cluster:

1. Log into **[MongoDB Atlas Console](https://cloud.mongodb.com/)**.
2. Go to your cluster and select the **Search & Vector Search** tab.
3. Click **Create Search Index** and choose **JSON Editor** under **Atlas Vector Search**.
4. Select target database (e.g., `ai-docqa-mern`) and target collection: **`chunks`**.
5. Set Index Name: **`vector_index`**.
6. Paste the following JSON configuration:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 1536,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "user"
    },
    {
      "type": "filter",
      "path": "document"
    }
  ]
}
```

7. Click **Create Vector Search Index**.

---

## 🔑 Environment Variables

### Backend Configuration (`backend/.env`)

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/ai-docqa-mern?retryWrites=true&w=majority
JWT_SECRET=supersecretjwtkey_aidocqa_mern_2026
OPENAI_API_KEY=sk-proj-...
ANTHROPIC_API_KEY=sk-ant-...
```

### Frontend Configuration (`frontend/.env`)

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 🚀 Quickstart & Installation

### 1. Setup & Run Backend

```bash
cd backend
npm install
npm run dev
```

The backend server will start on `http://localhost:5000`.

### 2. Setup & Run Frontend

```bash
cd frontend
npm install
npm run dev
```

The Vite frontend development server will start on `http://localhost:5173`.

---

## 🧪 Verification & Testing Suite

You can run automated test verification scripts inside the `backend/` directory to validate each component independently:

```bash
# 1. Test Auth (Register, Login, Password Hashing, JWT Verification)
node test_phase1.js

# 2. Test Chunker Service (~500 tokens, ~50 overlap, sentence splitting)
node test_chunker.js

# 3. Test Chunk Database Storage & 1536-dim Embedding Schema
node test_phase2.js

# 4. Test Vector Search & Cosine Similarity Ranking Quality
node test_retrieval.js

# 5. Test SSE Streaming Tokens & MongoDB ChatSession Persistence
node test_phase4.js
```

---

## 📜 API Endpoint Reference

### Authentication (`/api/auth`)
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Authenticate user & return JWT token
- `GET /api/auth/me` - Get current user profile (Protected)

### Documents (`/api/documents`)
- `POST /api/documents/upload` - Upload PDF document & trigger background ingestion (Protected)
- `GET /api/documents` - List authenticated user's documents (Protected)
- `GET /api/documents/:id` - Get document metadata (Protected)
- `DELETE /api/documents/:id` - Delete document and cascade delete associated chunks (Protected)

### Chat (`/api/chat`)
- `POST /api/chat/sessions` - Create chat session (optional `documentId` scope) (Protected)
- `GET /api/chat/sessions` - List user's chat sessions (Protected)
- `GET /api/chat/sessions/:id` - Get chat session with message history (Protected)
- `POST /api/chat/sessions/:id/message` - SSE streaming endpoint for grounded RAG answers (Protected)

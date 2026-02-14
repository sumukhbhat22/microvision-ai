# Micro-Vision AI — Microplastic Detection System

Smartphone-based microplastic detection using UV-fluorescence microscopy images analysed by Google Gemini AI.

---

## Quick Start

### 1. Get a Gemini API Key (free)

1. Go to **https://aistudio.google.com/apikey**
2. Click **"Create API Key"**
3. Copy the key

### 2. Configure the key

Open `server/.env` and replace the placeholder:

```
GEMINI_API_KEY=paste-your-key-here
```

### 3. Install dependencies

```bash
# Frontend
npm install

# Backend
cd server && npm install
```

### 4. Run the app

You need **two terminals**:

**Terminal 1 — Backend:**
```bash
cd server
npm run dev
```

**Terminal 2 — Frontend:**
```bash
npm run dev
```

Then open **http://localhost:8080** in your browser.

---

## How It Works

1. **Upload** a UV-fluorescence microscopy image of a water sample stained with Nile Red
2. The frontend sends the image (as base64) to the Express backend at `/api/analyze`
3. The backend calls **Google Gemini 2.0 Flash** with the image and a scientific analysis prompt
4. Gemini returns structured JSON with particle counts, polymer classification, size distribution, and risk level
5. The frontend renders an interactive results dashboard

---

## Project Structure

```
microscan-ai-main/
├── server/                 # Express.js backend
│   ├── index.js            # API server (Gemini integration)
│   ├── package.json
│   └── .env                # ← Put your GEMINI_API_KEY here
├── src/                    # React frontend (Vite + Tailwind + shadcn/ui)
│   ├── components/
│   │   ├── AnalysisPanel.tsx    # Calls /api/analyze
│   │   ├── ResultsDashboard.tsx # Displays analysis results
│   │   ├── ImageUpload.tsx      # Drag & drop image upload
│   │   ├── Header.tsx
│   │   ├── HeroSection.tsx
│   │   └── ProtocolGuide.tsx
│   ├── lib/
│   │   └── api.ts          # API client (replaces old Supabase calls)
│   └── pages/
│       └── Index.tsx
├── package.json
├── vite.config.ts          # Proxies /api → localhost:3001
└── tailwind.config.ts
```

---

## API Endpoints

| Method | Path           | Description                          |
|--------|----------------|--------------------------------------|
| POST   | `/api/analyze` | Send `{ imageBase64 }` for analysis  |
| GET    | `/api/health`  | Health check + API key status        |

---

## Production Deployment

```bash
# Build the frontend
npm run build

# The output is in dist/ — serve it with any static file server
# Run the backend with:
cd server && npm start
```

For production, point your static server (Nginx, Vercel, etc.) to proxy `/api/*` requests to the Express backend.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, shadcn/ui, Recharts
- **Backend:** Express.js, Google Generative AI SDK
- **AI Model:** Gemini 2.0 Flash (multimodal vision)

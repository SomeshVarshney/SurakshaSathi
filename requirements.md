# SurakshaSathi — Project Requirements

**Tagline:** *Ek awaaz, har digital khatre se suraksha.*

This document lists all system, runtime, dependency, environment, and browser requirements for running and testing the complete **SurakshaSathi** repository (`backend/` and `frontend/`).

---

## 1. System & Runtime Requirements

| Requirement | Minimum / Verified Version | Notes |
|---|---|---|
| **Operating System** | Windows 10/11, macOS, or Linux | One-click launcher (`start-surakshasathi.bat`) is for Windows |
| **Node.js** | `v22.17.1` (LTS v20+ supported) | Native `fetch`, `FormData`, and `Blob` required by backend |
| **npm** | `10.9.2` (v10+ supported) | Package management & script runner |
| **Git** | `2.40+` | Version control & branch workflow |
| **Browser** | Chrome / Edge (Desktop or Android) | Required for Web Speech API (`SpeechRecognition`) |
| **HTTPS (Mobile)** | Required outside `localhost` | Mobile browsers require HTTPS for microphone access |

---

## 2. Backend Dependencies (`backend/package.json`)

### Production Dependencies
- `@google/generative-ai` `^0.21.0` — Primary Gemini LLM integration
- `msedge-tts` — Microsoft Edge Neural TTS (`hi-IN-SwaraNeural`, `en-IN-NeerjaNeural`)
- `express` `^4.21.2` — REST API server
- `cors` `^2.8.5` — Cross-origin configuration for frontend
- `dotenv` `^16.4.7` — Environment variable loading (`backend/.env`)
- `express-rate-limit` `^7.5.0` — API rate limiting
- `helmet` `^8.0.0` — HTTP security headers
- `zod` `^3.24.1` — Request & schema validation

### Development & Testing Dependencies
- `typescript` `^5.7.2`
- `tsx` `^4.19.2`
- `vitest` `^2.1.8`
- `supertest` `^7.0.0`
- `@types/express` `^5.0.0`, `@types/cors` `^2.8.17`, `@types/node` `^22.10.1`, `@types/supertest` `^6.0.2`

---

## 3. Frontend Dependencies (`frontend/package.json`)

### Production Dependencies
- `react` `^18.3.1` & `react-dom` `^18.3.1`
- `react-router-dom` `^7.1.1` — Client-side routing (`/`, `/scam-check`, `/emergency`, `/drill`)
- `lucide-react` `^0.469.0` — Accessible UI icons
- `tesseract.js` `^5.1.1` — Client-side OCR for suspicious screenshot uploads

### Development & Testing Dependencies
- `vite` `^6.0.7` & `@vitejs/plugin-react` `^4.3.4`
- `typescript` `^5.7.2`
- `tailwindcss` `^3.4.17`, `postcss` `^8.4.49`, `autoprefixer` `^10.4.20`
- `@playwright/test` — End-to-end browser verification (`chromium` installed via `npx playwright install chromium`)
- `vitest` `^2.1.8`

---

## 4. Environment Variables (`backend/.env`)

Copy `.env.example` to `backend/.env` and configure:

```env
PORT=4000
NODE_ENV=development
FRONTEND_ORIGIN=http://localhost:5173

# Primary AI Provider (Gemini)
AI_PROVIDER=gemini
GEMINI_API_KEY=<your-gemini-api-key>
GEMINI_MODEL=gemini-3.5-flash-lite

# Fallback AI Provider & Whisper Audio Transcription (Groq)
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=openai/gpt-oss-20b
GROQ_API_BASE_URL=https://api.groq.com/openai/v1

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=60

# Frontend API Base (optional override)
VITE_API_BASE_URL=http://localhost:4000/api
```

### Offline / Missing-Key Behavior
- **Module B (Emergency 1930):** Works 100% deterministically without any AI key.
- **Module C (Scam Drill):** Falls back to deterministic scripted scenarios if AI keys are missing.
- **Module A (Scam Check):** Safely returns `NOT_SURE` with an availability notice rather than inventing results.
- **Voice Output:** Uses Edge TTS (`hi-IN-SwaraNeural` / `en-IN-NeerjaNeural`) and falls back to female browser `speechSynthesis` if offline.

---

## 5. Installation & Verification Commands

### One-Click Launch (Windows)
Double-click `start-surakshasathi.bat` in the root folder.

### Manual Setup
```bash
# Backend
cd backend
npm install
npm run build
npm test
npm run dev

# Frontend
cd frontend
npm install
npm run build
npm run dev
```

### End-to-End Tests (Playwright)
```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

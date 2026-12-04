# SurakshaSathi
**Ek awaaz, har digital khatre se suraksha.**

A multilingual (Hindi, English, Hinglish), voice-first AI scam protection companion built for Indian citizens aged 50–65.

## Modules
1. **Is This a Scam? (`Module A`)**: Voice, text, or screenshot OCR check with up to 2 adaptive follow-up questions and 3 clear outcomes (`SCAM`, `LOOKS_SAFE`, `NOT_SURE`).
2. **I've Just Been Scammed (`Module B`)**: Immediate spoken 1930 & `https://cybercrime.gov.in/` emergency guidance (works without AI), one-question-at-a-time collector, and safe complaint summary.
3. **Scam Drill (`Module C`)**: Interactive fictional scam call practice (Fake Bank KYC, Fake Courier, Digital Arrest) with safety interruption and friendly debrief.

## Quick Start (Local Development)

### 1. Environment Setup
Copy `.env.example` to `backend/.env` and optionally add your `GEMINI_API_KEY`:
```bash
cp .env.example backend/.env
```
> If `GEMINI_API_KEY` is not set, Emergency (Module B) and Scam Drill (Module C) work fully with deterministic logic, and Scam Check (Module A) safely returns `NOT_SURE` with a clear notice that AI analysis is unavailable.

### 2. Run Backend
```bash
cd backend
npm install
npm run dev
```
Backend runs on `http://localhost:4000`.

### 3. Run Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

### 4. HTTPS Note for Mobile Testing
Mobile browsers require HTTPS for microphone (`SpeechRecognition`) access unless running on `localhost`. Deploy behind HTTPS (e.g., Vercel/Netlify for frontend + Render/Railway for backend) or use an HTTPS tunnel when testing on a physical phone.

## Running Tests
```bash
cd backend
npm test
```

```bash
cd frontend
npm run build
```

## Documentation
- [API Contract](docs/API_CONTRACT.md)
- [Safety Rules](docs/SAFETY_RULES.md)
- [Testing Guide](docs/TESTING.md)

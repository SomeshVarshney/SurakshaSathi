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
npm run test:e2e
```

## Evaluation & Benchmark Results

### Automated Test Suite
- **Backend (`vitest run`):** `27/27` tests passed across `safety.test.ts` (8), `api.test.ts` (9), and `conversational.test.ts` (10, including live Edge TTS `hi-IN-SwaraNeural` synthesis, language detection/switching, and bilingual summary generation).
- **Frontend E2E (`playwright test`):** `4/4` end-to-end flows passed (Home & Hindi/English switching, Module A fake KYC check, Module B 1930 + summary, Module C Digital Arrest drill + debrief).

### Live Dataset Evaluation (`sidzzz07/scamshield-dataset` — Test Split)
Evaluated 60 representative messages (Hindi/Hinglish, ambiguous/difficult, English scam, and English benign) against the live `POST /api/scam/analyze` endpoint:

| Metric | Result |
|---|---|
| **Total Selected / Evaluated** | `60` selected / `52` evaluated (`8` hit 45s client timeout prior to adding 12s per-provider timeout) |
| **Confusion Matrix** | `TP: 30`, `FP: 1`, `TN: 19`, `FN: 2` |
| **Accuracy** | **94.23%** (`0.9423`) |
| **Scam Precision** | **96.77%** (`0.9677`) |
| **Scam Recall** | **93.75%** (`0.9375`) |
| **Scam F1 Score** | **95.24%** (`0.9524`) |
| **Average Response Time** | `10,523.5 ms` |

- **False Positives (1):** `real_048443` (casual friend money-transfer request classified as `SCAM`).
- **False Negatives (2):** `real_032290` (Hinglish spam) and `real_059893` (loan message) both safely returned `NOT_SURE` rather than `LOOKS_SAFE`.
- Following this benchmark, a `12,000 ms` per-provider timeout (`AI_CALL_TIMEOUT_MS`) was added to `aiService.ts` so stalled Gemini requests fail over immediately to Groq (`openai/gpt-oss-20b`).

## Documentation
- [API Contract](docs/API_CONTRACT.md)
- [Safety Rules](docs/SAFETY_RULES.md)
- [Testing Guide](docs/TESTING.md)
- [Evaluation & Matrix Report](docs/EVALUATION_RESULTS.md)
- [Project Requirements](requirements.md)
- [ScamShield 60-Sample Benchmark Script](scripts/eval_scamshield.py)

## Team & Member Contributions

| Member | Role & Branch | Key Ownership |
|---|---|---|
| **Shourya Pachauri** *(Member 1)* | Scam Detection & AI Safety Lead (`feature/scam-detection`) | Module A (`ScamCheckPage.tsx`, `ResultCard.tsx`, `scamRoutes.ts`, `scamService.ts`, `scamAnalysis.ts`, `syntheticScams.ts`), Pre/Post-AI safety guardrails (`safetyService.ts`), Gemini + Groq LLM routing (`aiService.ts`), `SAFETY_RULES.md`, and live `eval_scamshield.py` dataset evaluation. |
| **Somesh Varshney** *(Member 2)* | Emergency Response & Voice Engine Lead (`feature/emergency-response`) | Module B (`EmergencyPage.tsx`, `EmergencyBanner.tsx`, `emergencyRoutes.ts`, `emergencyService.ts`, `emergencyAssistant.ts`), hands-free conversational voice state machine (`voiceService.ts`, `ConversationalVoicePanel.tsx`), Edge TTS female voices (`ttsService.ts`, `voiceRoutes.ts`), and `API_CONTRACT.md`. |
| **Ayush Gupta** *(Member 3)* | Scam Drill, Multilingual UI & QA Lead (`feature/scam-drill`) | Module C (`ScamDrillPage.tsx`, `drillRoutes.ts`, `drillService.ts`, `drillAssistant.ts`), Home Hub & Devanagari Hindi/Hinglish/English UX (`HomePage.tsx`, `LanguageSelector.tsx`, `useLanguage.tsx`, `App.tsx`), automatic language detection (`languageDetectionService.ts`), bilingual summaries (`summaryService.ts`, `BilingualSummaryCard.tsx`), Vitest/Supertest & Playwright E2E test suites, and `TESTING.md`. |

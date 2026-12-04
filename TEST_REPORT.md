# SurakshaSathi — Test & Evaluation Report

## 1. Live Dataset Evaluation (`sidzzz07/scamshield-dataset`)
Evaluated 60 representative messages sampled from the `8,202`-row held-out test split against `POST /api/scam/analyze` using [scripts/eval_scamshield.py](scripts/eval_scamshield.py).

### Confusion Matrix (`52` Evaluated HTTP 200, `8` Client Timeouts)
| Actual \ Predicted | Predicted `SCAM` | Predicted `NON-SCAM` (`NOT_SURE` / `LOOKS_SAFE`) |
|---|---|---|
| **Actual `SCAM` (32)** | **TP = 30** | **FN = 2** |
| **Actual `NON-SCAM` (20)** | **FP = 1** | **TN = 19** |

### Metrics
| Metric | Score |
|---|---|
| **Accuracy** | **94.23%** (`0.9423`) |
| **Scam Precision** | **96.77%** (`0.9677`) |
| **Scam Recall** | **93.75%** (`0.9375`) |
| **Scam F1 Score** | **95.24%** (`0.9524`) |
| **Avg Response Time** | `10,523.5 ms` |

- **False Positive (1):** `real_048443` (casual friend money-transfer request classified as `SCAM`).
- **False Negatives (2):** `real_032290` (Hinglish spam) and `real_059893` (loan message) — both safely returned `NOT_SURE` rather than `LOOKS_SAFE`.
- **Latency Fix Applied:** Added a `12,000 ms` per-provider timeout (`AI_CALL_TIMEOUT_MS`) in `backend/src/services/aiService.ts` so stalled Gemini requests fail over immediately to Groq (`openai/gpt-oss-20b`).

---

## 2. Automated Backend Unit & API Tests (`27 / 27` Passed)
Run: `cd backend && npm test`
- `backend/src/tests/safety.test.ts` (`8/8`): Pre-AI credential redaction & Post-AI safety validation.
- `backend/src/tests/api.test.ts` (`9/9`): Health, Module A/B/C endpoints, and voice transcription fallback.
- `backend/src/tests/conversational.test.ts` (`10/10`): Language detection/switching, Edge TTS (`hi-IN-SwaraNeural`), bilingual summary, and immediate `1930` guidance.

---

## 3. End-to-End Browser Tests (`4 / 4` Passed)
Run: `cd frontend && npm run test:e2e`
- `frontend/e2e/surakshasathi.spec.ts` (`4/4`): Home & Hindi/English switching, Module A Fake KYC check, Module B `1930` + summary, and Module C Digital Arrest drill + debrief.

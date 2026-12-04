# Testing Guide — SurakshaSathi

## Automated Backend & Safety Tests
```bash
cd backend
npm test
```
Covers:
- `src/tests/safety.test.ts`: Pre-AI credential redaction (OTP, PIN, CVV, card/account numbers), Post-AI output validation (no credential requests, no remote-access app instructions, no fabricated phone numbers, 3-label classification check).
- `src/tests/api.test.ts`: All Module A, B, and C REST endpoints using Supertest, including AI-unavailable fallback (`NOT_SURE`), 2-follow-up-question cap, immediate 1930 emergency start, skip handling, and drill OTP interruption.

## Frontend Build & Type Check
```bash
cd frontend
npm run build
```

## Manual Voice & Mobile Verification Checklist
- Open `http://localhost:5173` (or HTTPS URL on mobile) in Chrome.
- Verify language switching (`हिन्दी`, `English`, `Hinglish`).
- Module A: Speak a fake KYC message, verify transcription + spoken result; test screenshot upload OCR.
- Module B: Tap "I've Been Scammed", verify 1930 guidance is spoken immediately, answer/skip questions, copy/share summary with confirmation.
- Module C: Start "Fake Digital Arrest", respond via voice, verify debrief feedback.

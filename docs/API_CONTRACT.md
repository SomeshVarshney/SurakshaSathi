# SurakshaSathi API Contract

Base URL: `/api`

## Health
- `GET /api/health` -> `{ status: "ok", service: "SurakshaSathi API", aiConfigured: boolean }`

## Module A — Scam Detection
- `POST /api/scam/analyze`
  - Request: `{ message: string, language: "hi-IN" | "en-IN" | "hinglish", followUpAnswers: Array<{ question: string, answer: string }> }`
  - Response: `{ classification: "SCAM" | "LOOKS_SAFE" | "NOT_SURE", reason: string, nextAction: string, spokenResponse: string, followUpQuestion: string | null, aiAvailable: boolean, safetyNotice?: string }`
  - Enforces a maximum of 2 follow-up questions per session.
- `GET /api/scam/examples`
  - Returns synthetic developer-created scam examples.

## Module B — Emergency Response
- `POST /api/emergency/start`
  - Request: `{ language: "hi-IN" | "en-IN" | "hinglish" }`
  - Response: `{ sessionId: string, urgentMessage: string, helpline: "1930", portal: "https://cybercrime.gov.in/", firstQuestion: string }`
  - Works deterministically without any AI API call.
- `POST /api/emergency/collect`
  - Request: `{ sessionId: string, answer: string, language: "hi-IN" | "en-IN" | "hinglish", skip?: boolean }`
  - Response: `{ nextQuestion: string | null, incidentData: Record<string, string>, completed: boolean, safetyNotice?: string }`
- `POST /api/emergency/summary`
  - Request: `{ sessionId: string, language: "hi-IN" | "en-IN" | "hinglish" }`
  - Response: `{ summary: string, spokenSummary: string, missingFields: string[], fields: Record<string, string> }`

## Module C — Scam Drill
- `POST /api/drill/start`
  - Request: `{ scenario: "fake_kyc" | "fake_courier" | "digital_arrest", language: "hi-IN" | "en-IN" | "hinglish" }`
  - Response: `{ scenarioId: string, callerMessage: string }`
- `POST /api/drill/respond`
  - Request: `{ scenarioId: string, response: string, turn: number }`
  - Response: `{ callerResponse: string, isComplete: boolean, safetyWarning: string | null }`
- `POST /api/drill/evaluate`
  - Request: `{ scenarioId: string }`
  - Response: `{ score: number, recognizedWarnings: string[], missedWarnings: string[], feedback: string, recommendedResponse: string }`

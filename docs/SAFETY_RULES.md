# SurakshaSathi Safety Rules

1. **Zero Credential Collection**: Never ask for OTP, UPI PIN, CVV, password, full card number, or full bank account number.
2. **Pre-AI Redaction**: `sanitizeUserInput()` in `backend/src/services/safetyService.ts` redacts OTPs, PINs, CVVs, passwords, card numbers, and account numbers before any AI processing or logging, and returns an immediate warning.
3. **Post-AI Validation**: `validateModelOutput()` rejects any model output that asks for secrets, tells the user to install remote-access apps (e.g., AnyDesk/TeamViewer), share their screen, transfer to a "safe account", approve a collect request, or fabricates helpline numbers.
4. **Official Assistance Only**: Only `1930` and `https://cybercrime.gov.in/` are provided as official helplines/portals. For bank contacts, users are directed to their bank's official app, website, or the number printed on their card.
5. **Deterministic Fallbacks**:
   - Emergency guidance (`POST /api/emergency/start`) works without AI.
   - If AI is unavailable, scam analysis returns `NOT_SURE` with clear notice rather than inventing a result.
6. **Privacy**: Conversations, audio, and screenshots are not persisted to disk.

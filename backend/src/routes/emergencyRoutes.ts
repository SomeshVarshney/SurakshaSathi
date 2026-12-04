import { Request, Response, Router } from 'express';
import { validateBody } from '../middleware/validateRequest';
import {
  EmergencyCollectRequestSchema,
  EmergencyStartRequestSchema,
  EmergencySummaryRequestSchema,
} from '../schemas/apiSchemas';
import {
  collectEmergencyAnswer,
  generateEmergencySummary,
  startEmergencySession,
} from '../services/emergencyService';

const router = Router();

router.post('/start', validateBody(EmergencyStartRequestSchema), (req: Request, res: Response) => {
  const result = startEmergencySession(req.body.language);
  res.json(result);
});

router.post('/collect', validateBody(EmergencyCollectRequestSchema), (req: Request, res: Response) => {
  const { sessionId, answer, language, skip } = req.body;
  const result = collectEmergencyAnswer(sessionId, answer, language, skip);
  res.json(result);
});

router.post('/summary', validateBody(EmergencySummaryRequestSchema), (req: Request, res: Response) => {
  const { sessionId, language } = req.body;
  const result = generateEmergencySummary(sessionId, language);
  res.json(result);
});

export default router;

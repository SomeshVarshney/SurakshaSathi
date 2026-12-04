import { Request, Response, Router } from 'express';
import { SYNTHETIC_SCAM_EXAMPLES } from '../data/syntheticScams';
import { validateBody } from '../middleware/validateRequest';
import { ScamAnalyzeRequestSchema, ScamSummaryRequestSchema } from '../schemas/apiSchemas';
import { analyzeScamReport } from '../services/scamService';
import { generateBilingualScamSummary } from '../services/summaryService';

const router = Router();

router.post('/analyze', validateBody(ScamAnalyzeRequestSchema), async (req: Request, res: Response) => {
  try {
    const result = await analyzeScamReport(req.body);
    res.json(result);
  } catch {
    res.status(500).json({
      classification: 'NOT_SURE',
      reason: 'An unexpected error occurred during analysis.',
      nextAction: 'Do not share OTP, PIN, or money. Verify through your bank official number.',
      spokenResponse: 'Sorry, something went wrong. Please do not share any OTP or PIN, and verify through your bank official number.',
      followUpQuestion: null,
      aiAvailable: false,
    });
  }
});

router.get('/examples', (_req: Request, res: Response) => {
  res.json({ examples: SYNTHETIC_SCAM_EXAMPLES });
});

router.post('/summary', validateBody(ScamSummaryRequestSchema), async (req: Request, res: Response) => {
  try {
    const { conversationHistory, classification } = req.body;
    const summary = await generateBilingualScamSummary(conversationHistory, classification);
    res.json(summary);
  } catch {
    res.status(500).json({ error: 'Could not generate bilingual summary.' });
  }
});

export default router;

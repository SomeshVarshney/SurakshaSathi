import { Request, Response, Router } from 'express';
import { validateBody } from '../middleware/validateRequest';
import {
  DrillEvaluateRequestSchema,
  DrillRespondRequestSchema,
  DrillStartRequestSchema,
} from '../schemas/apiSchemas';
import { evaluateDrill, respondDrill, startDrill } from '../services/drillService';

const router = Router();

router.post('/start', validateBody(DrillStartRequestSchema), (req: Request, res: Response) => {
  const { scenario, language } = req.body;
  const result = startDrill(scenario, language);
  res.json(result);
});

router.post('/respond', validateBody(DrillRespondRequestSchema), async (req: Request, res: Response) => {
  const { scenarioId, response, turn } = req.body;
  const result = await respondDrill(scenarioId, response, turn);
  res.json(result);
});

router.post('/evaluate', validateBody(DrillEvaluateRequestSchema), async (req: Request, res: Response) => {
  const { scenarioId } = req.body;
  const result = await evaluateDrill(scenarioId);
  res.json(result);
});

export default router;

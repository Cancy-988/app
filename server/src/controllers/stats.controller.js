import * as statsService from '../services/stats.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { parseDateOnly } from '../utils/dates.js';

export async function getOverview(req, res) {
  const today = req.query.today ? parseDateOnly(req.query.today) : undefined;
  sendSuccess(res, { data: await statsService.overview(req.user.id, today) });
}

import * as applicationService from '../services/application.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export async function list(req, res) {
  sendSuccess(res, { data: await applicationService.list(req.user.id, req.query) });
}

export async function create(req, res) {
  const application = await applicationService.create(req.user.id, req.body);
  sendSuccess(res, { status: 201, message: 'Application added', data: application });
}

export async function getOne(req, res) {
  const application = await applicationService.findOwned(req.user.id, req.params.id);
  sendSuccess(res, { data: application });
}

export async function update(req, res) {
  const application = await applicationService.update(req.user.id, req.params.id, req.body);
  sendSuccess(res, { message: 'Application updated', data: application });
}

export async function remove(req, res) {
  await applicationService.remove(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Application deleted', data: { id: req.params.id } });
}

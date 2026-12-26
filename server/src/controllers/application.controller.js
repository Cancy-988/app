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

export async function changeStatus(req, res) {
  const application = await applicationService.changeStatus(req.user.id, req.params.id, req.body);
  sendSuccess(res, { message: 'Status updated', data: application });
}

export async function archive(req, res) {
  const application = await applicationService.archive(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Application archived', data: application });
}

export async function restore(req, res) {
  const application = await applicationService.restore(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Application restored', data: application });
}

export async function addInterview(req, res) {
  const application = await applicationService.addInterview(req.user.id, req.params.id, req.body);
  sendSuccess(res, { status: 201, message: 'Interview added', data: application });
}

export async function updateInterview(req, res) {
  const { id, interviewId } = req.params;
  const application = await applicationService.updateInterview(
    req.user.id,
    id,
    interviewId,
    req.body,
  );
  sendSuccess(res, { message: 'Interview updated', data: application });
}

export async function removeInterview(req, res) {
  const { id, interviewId } = req.params;
  const application = await applicationService.removeInterview(req.user.id, id, interviewId);
  sendSuccess(res, { message: 'Interview removed', data: application });
}

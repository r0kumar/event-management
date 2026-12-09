import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  getEventParticipantDetail,
  getEventStats,
  listEventParticipants,
  streamParticipantsCsv,
  updateEventParticipantStatus,
} from '../services/participantService.js';

export const getStats = asyncHandler(async (req, res) => {
  const stats = await getEventStats(req.event);
  res.status(200).json(stats);
});

export const getParticipants = asyncHandler(async (req, res) => {
  const result = await listEventParticipants(req.event, req.query);
  res.status(200).json(result);
});

export const getParticipantDetail = asyncHandler(async (req, res) => {
  const participant = await getEventParticipantDetail(
    req.event,
    req.params.registrationId
  );
  res.status(200).json({ participant });
});

export const exportParticipantsCsv = asyncHandler(async (req, res) => {
  await streamParticipantsCsv(req.event, req.query, res);
});

export const patchParticipantStatus = asyncHandler(async (req, res) => {
  const participant = await updateEventParticipantStatus(
    req.event,
    req.params.registrationId,
    req.body.status
  );
  res.status(200).json({ participant });
});

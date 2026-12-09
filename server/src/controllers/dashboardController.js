import { asyncHandler } from '../middleware/asyncHandler.js';
import { getOrganizationDashboard } from '../services/dashboardService.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await getOrganizationDashboard(req.user.id);
  res.status(200).json(data);
});

// src/routes/business.routes.js - /api/business/...
import { Router } from 'express';
import { createBusinessProfile, getMyBusiness } from '../controllers/business.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Both routes: must be logged in AND have the 'business' role.
router.post('/', requireAuth, requireRole('business'), createBusinessProfile);
router.get('/me', requireAuth, requireRole('business'), getMyBusiness);

export default router;

// src/routes/auth.routes.js - /api/auth/...
import { Router } from 'express';
import { register, login, me } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);       // public
router.post('/login', login);             // public
router.get('/me', requireAuth, me);       // requireAuth runs first, then me

export default router;

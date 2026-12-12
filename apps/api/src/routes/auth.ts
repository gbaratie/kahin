import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { handleAsync } from '../middleware/handleAsync.js';
import {
  safeEqualUtf8,
  signAdminToken,
  TOKEN_TTL_SECONDS,
} from '../auth/adminToken.js';

export const authRoutes = Router();

/**
 * Freine la force brute sur le mot de passe animateur :
 * 10 tentatives par IP et par quart d'heure, les connexions réussies ne comptent pas.
 */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Trop de tentatives, réessayez dans quelques minutes.' },
});

authRoutes.post(
  '/login',
  loginLimiter,
  handleAsync(async (req, res) => {
    const secret = process.env.ADMIN_AUTH_SECRET;
    const expectedUser = process.env.ADMIN_USERNAME;
    const expectedPass = process.env.ADMIN_PASSWORD;
    if (!secret || !expectedUser || !expectedPass) {
      res.status(503).json({
        error: 'Admin authentication not configured on server',
      });
      return;
    }
    const username =
      typeof req.body?.username === 'string' ? req.body.username : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (
      !safeEqualUtf8(username, expectedUser) ||
      !safeEqualUtf8(password, expectedPass)
    ) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const token = signAdminToken(secret, TOKEN_TTL_SECONDS);
    res.json({ token, expiresIn: TOKEN_TTL_SECONDS });
  })
);

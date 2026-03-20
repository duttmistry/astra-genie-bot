import express from 'express';
import { IsUserInGbqPCHierarchy } from '../modules/role-validation/controllers/read.controller.js';

const router = express.Router();
/**
 * @swagger
 * /api/v1/user-validation:
 *   get:
 *     summary: Validate if user exists in GBQ PC hierarchy
 *     tags: [Role Validation]
 *     description: |
 *       Validates whether the given user email
 *       exists in the GBQ PC hierarchy.
 *
 *     parameters:
 *       - in: header
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *           enum:
 *             - dutt.mistry@drreddys.com
 *             - dutt@drreddys.com
 *         description: |
 *           Select an email from dropdown:
 *           - **dutt.mistry@drreddys.com** → valid email
 *           - **dutt@drreddys.com** → invalid email (for error testing)
 *
 *     responses:
 *       200:
 *         description: User exists in GBQ PC hierarchy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: User exists in GBQ PC hierarchy
 *                 data:
 *                   type: object
 *                   properties:
 *                     isInHierarchy:
 *                       type: boolean
 *                       example: true
 *
 *       400:
 *         description: Email header missing or invalid
 *
 *       404:
 *         description: User not found in hierarchy
 *
 *       500:
 *         description: Internal server error
 */

router.get('/', IsUserInGbqPCHierarchy);

export default router;

/**
 * Default Filters routes
 * Handles default filter management endpoints
 */
import express from 'express';
import * as defaultFiltersController from '../modules/default-filters/controllers/index.js';
import {
  validateDefaultFiltersHeaders,
  defaultFiltersHeaderSchema,
} from '../validators/default-filters.validator.js';
import { validate } from '../middleware/validator.js';
import { saveDefaultFilterSchema } from '../validators/default-filters.validator.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Default Filters
 *   description: APIs for managing user-specific default filters for reports
 */

/**
 * @swagger
 * /api/{api_version}/filters/defaults:
 *   get:
 *     summary: Get all default filters for the authenticated user
 *     tags: [Default Filters]
 *     description: |
 *       Returns only active reports assigned to the user's role with their default filters.
 *       If a report has no saved default filters, an empty object is returned.
 *     parameters:
 *       - in: path
 *         name: api_version
 *         required: true
 *         schema:
 *           type: string
 *           enum: [v1]
 *           default: v1
 *         description: API version
 *         example: v1
 *       - in: header
 *         name: user_email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *         description: User email address
 *         example: user@example.com
 *     responses:
 *       200:
 *         description: Default filters retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     reports:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           report_key:
 *                             type: string
 *                             example: "astra_report"
 *                           default_filters:
 *                             type: object
 *                             description: Saved default filters (empty object if none saved)
 *                             example: {}
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       400:
 *         description: Validation error - missing or invalid user_email header
 *       401:
 *         description: Unauthorized - user not found or not authorized
 *       500:
 *         description: Internal server error
 */
router.get(
  '/defaults',
  validateDefaultFiltersHeaders(defaultFiltersHeaderSchema),
  defaultFiltersController.getDefaultFilters
);

/**
 * @swagger
 * /api/{api_version}/filters/defaults:
 *   post:
 *     summary: Save or update default filter for a report
 *     tags: [Default Filters]
 *     description: |
 *       Creates a new default filter or updates an existing one for a user and report.
 *       This is an UPSERT operation - if a default filter already exists for the user and report,
 *       it will be updated; otherwise, a new one will be created.
 *     parameters:
 *       - in: path
 *         name: api_version
 *         required: true
 *         schema:
 *           type: string
 *           enum: [v1]
 *           default: v1
 *         description: API version
 *         example: v1
 *       - in: header
 *         name: user_email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *         description: User email address
 *         example: user@example.com
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - report_key
 *               - filters
 *             properties:
 *               report_key:
 *                 type: string
 *                 description: Report key from report_master
 *                 example: "astra_report"
 *               filters:
 *                 type: object
 *                 description: Filter object to save as default
 *                 additionalProperties: true
 *                 example:
 *                   month: "all"
 *                   division: "gantra"
 *     responses:
 *       200:
 *         description: Default filter updated successfully
 *       201:
 *         description: Default filter saved successfully
 *       400:
 *         description: Validation error - missing email, invalid report_key, or invalid request body
 *       401:
 *         description: Unauthorized - user does not have access to the specified report
 *       500:
 *         description: Internal server error
 */
router.post(
  '/defaults',
  validateDefaultFiltersHeaders(defaultFiltersHeaderSchema),
  validate(saveDefaultFilterSchema, 'body'),
  defaultFiltersController.saveDefaultFilter
);

/**
 * @swagger
 * /api/{api_version}/filters/defaults/{id}:
 *   delete:
 *     summary: Delete default filter by ID
 *     tags: [Default Filters]
 *     description: |
 *       Deletes a default filter by ID. Only allows deletion of filters belonging to the authenticated user.
 *     parameters:
 *       - in: path
 *         name: api_version
 *         required: true
 *         schema:
 *           type: string
 *           enum: [v1]
 *           default: v1
 *         description: API version
 *         example: v1
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Default filter ID
 *         example: 1
 *       - in: header
 *         name: user_email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *         description: User email address
 *         example: user@example.com
 *     responses:
 *       200:
 *         description: Default filter deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 1
 *                     report_key:
 *                       type: string
 *                       example: "astra_report"
 *                 message:
 *                   type: string
 *                   example: "Default filter deleted successfully"
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       400:
 *         description: Validation error - missing email or invalid id
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Default filter not found or does not belong to user
 *       500:
 *         description: Internal server error
 */
router.delete(
  '/defaults/:id',
  validateDefaultFiltersHeaders(defaultFiltersHeaderSchema),
  defaultFiltersController.deleteDefaultFilter
);

export default router;

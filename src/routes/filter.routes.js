/**
 * Filter routes
 * Backend-driven filter options by field_name (SM, RSM, ASM, TM, CLUSTER, DIVISION)
 */
import express from 'express';
import * as filterController from '../modules/filter/controllers/index.js';
import {
  validateFilterOptions,
  validateFilterOptionsPost,
  filterOptionsQuerySchema,
} from '../validators/filter.validator.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Filter Options
 *   description: APIs for fetching filter options by field name (SM, RSM, ASM, TM, CLUSTER, DIVISION)
 */

/**
 * @swagger
 * /api/filters/options:
 *   get:
 *     summary: Get filter options by field name
 *     tags: [Filter Options]
 *     description: |
 *       Returns options for the given field_name. SM, RSM, ASM, TM are fetched from pc_hierarchy;
 *       CLUSTER and DIVISION from gbq_vertical_division_mapping.
 *       field_name and search_value can be sent as query params or headers. search_value is required and must not be empty.
 *     parameters:
 *       - in: query
 *         name: field_name
 *         required: true
 *         schema:
 *           type: string
 *           enum: [SM, RSM, ASM, TM, CLUSTER, DIVISION]
 *         description: Filter field name
 *       - in: query
 *         name: search_value
 *         required: true
 *         schema:
 *           type: string
 *         description: Search string (required, must not be empty)
 *       - in: header
 *         name: user_email
 *         required: false
 *         schema:
 *           type: string
 *           format: email
 *         description: User email for audit log
 *     responses:
 *       200:
 *         description: Filter options retrieved successfully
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
 *                     field_name:
 *                       type: string
 *                       example: "SM"
 *                     options:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           filter_option_key:
 *                             type: string
 *                           filter_option_title:
 *                             type: string
 *                           filter_option_title_2:
 *                             type: string
 *                             nullable: true
 *       400:
 *         description: Validation error - invalid field_name, missing search_value, or empty search_value
 *       500:
 *         description: Internal server error
 */
router.get(
  '/options',
  validateFilterOptions(filterOptionsQuerySchema),
  filterController.getFilterOptions
);

/**
 * @swagger
 * /api/filters/options:
 *   post:
 *     summary: Get filter options by field name with optional body filters
 *     tags: [Filter Options]
 *     description: |
 *       Returns options for the given field_name, first scoped by optional body filters (ih, vh, dh, nsm, sm, rsm, asm, tm, cluster, division),
 *       then filtered by search_value on field_name. Use when you need cascading filters (e.g. filter divisions by cluster).
 *       field_name and search_value can be sent as headers or in body. search_value is optional for POST.
 *     parameters:
 *       - in: header
 *         name: field_name
 *         required: true
 *         schema:
 *           type: string
 *           enum: [SM, RSM, ASM, TM, CLUSTER, DIVISION]
 *       - in: header
 *         name: search_value
 *         required: false
 *         schema:
 *           type: string
 *       - in: header
 *         name: user_email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               ih: { type: array, items: { type: string }, description: Optional IH position IDs }
 *               vh: { type: array, items: { type: string }, description: Optional VH position IDs }
 *               dh: { type: array, items: { type: string }, description: Optional DH position IDs }
 *               nsm: { type: array, items: { type: string }, description: Optional NSM position IDs }
 *               sm: { type: array, items: { type: string }, description: Optional SM position IDs }
 *               rsm: { type: array, items: { type: string }, description: Optional RSM position IDs }
 *               asm: { type: array, items: { type: string }, description: Optional ASM position IDs }
 *               tm: { type: array, items: { type: string }, description: Optional TM position IDs }
 *               cluster: { type: array, items: { type: string }, description: Optional cluster values }
 *               division: { type: array, items: { type: string }, description: Optional division codes }
 *     responses:
 *       200:
 *         description: Filter options retrieved successfully
 *       400:
 *         description: Validation error
 *       500:
 *         description: Internal server error
 */
router.post('/options', validateFilterOptionsPost(), filterController.getFilterOptions);

export default router;

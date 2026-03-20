import express from 'express';
import {
  createMaterializedView,
  refreshMaterializedView,
} from '../modules/materialized-view/controllers/create.controller.js';
import {
  createAstraReportMaterializedView,
  createSampleAndPromoReportMaterializedView,
  createChemistMastersMaterializedView,
  createDailyCallDetailReportMaterializedView,
  createCallAndRcpaStatusReportMaterializedView,
  createCampaignReportMaterializedView,
  createHcpMastersMaterializedView,
  createRcpaReportMaterializedView,
} from '../modules/materialized-view/controllers/reports.controller.js';

const router = express.Router();

//#region [Swagger Tags]
/**
 * @swagger
 * tags:
 *   name: Materialized View
 *   description: APIs for creating and refreshing PostgreSQL materialized views
 */
//#endregion [Swagger Tags]

//#region [Create Materialized View]
/**
 * @swagger
 * /mv/create:
 *   get:
 *     summary: Create Materialized Views
 *     description: Creates Astra materialized views for all roles (PSR, ASM, RSM).
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: Materialized views created successfully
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
 *                     message:
 *                       type: string
 *                       example: "All materialized views created successfully"
 *                     roles:
 *                       type: object
 *                       properties:
 *                         PSR:
 *                           type: object
 *                           properties:
 *                             message:
 *                               type: string
 *                               example: "Astra report MV created for role: PSR"
 *                             recordCount:
 *                               type: integer
 *                               example: 607
 *                         ASM:
 *                           type: object
 *                           properties:
 *                             message:
 *                               type: string
 *                               example: "Astra report MV created for role: ASM"
 *                             recordCount:
 *                               type: integer
 *                               example: 83
 *                         RSM:
 *                           type: object
 *                           properties:
 *                             message:
 *                               type: string
 *                               example: "Astra report MV created for role: RSM"
 *                             recordCount:
 *                               type: integer
 *                               example: 22
 *                 requestId:
 *                   type: string
 *                   example: "d8c93ded-7158-4d2e-a69f-44eb99a7f90b"
 *       500:
 *         description: Internal server error
 */
router.get('/create', createMaterializedView);
//#endregion [Create Materialized View]

//#region [Refresh Materialized View]
/**
 * @swagger
 * /mv/refresh:
 *   get:
 *     summary: Refresh Materialized Views
 *     description: Refreshes Astra materialized views for all roles (PSR, ASM, RSM).
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: Materialized views refreshed successfully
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
 *                     message:
 *                       type: string
 *                       example: "All materialized views refreshed successfully"
 *                     roles:
 *                       type: object
 *                       properties:
 *                         PSR:
 *                           type: object
 *                           properties:
 *                             message:
 *                               type: string
 *                               example: "Astra report MV created for role: PSR"
 *                             recordCount:
 *                               type: integer
 *                               example: 607
 *                         ASM:
 *                           type: object
 *                           properties:
 *                             message:
 *                               type: string
 *                               example: "Astra report MV created for role: ASM"
 *                             recordCount:
 *                               type: integer
 *                               example: 83
 *                         RSM:
 *                           type: object
 *                           properties:
 *                             message:
 *                               type: string
 *                               example: "Astra report MV created for role: RSM"
 *                             recordCount:
 *                               type: integer
 *                               example: 22
 *                 requestId:
 *                   type: string
 *                   example: "c067220c-8147-4d7e-aa4b-7e0192e48732"
 *       500:
 *         description: Internal server error
 */
router.get('/refresh', refreshMaterializedView);
//#endregion [Refresh Materialized View]

//#region [Create Astra Report Materialized View]
/**
 * @swagger
 * /mv/astra-report/create:
 *   get:
 *     summary: Create Astra Report Materialized View
 *     description: Creates a materialized view from the astra_report table.
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: Astra Report materialized view created successfully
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
 *                     message:
 *                       type: string
 *                       example: "Astra Report materialized view created successfully"
 *                     recordCount:
 *                       type: integer
 *                       example: 15000
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 */
router.get('/astra-report/create', createAstraReportMaterializedView);
//#endregion [Create Astra Report Materialized View]

//#region [Create Sample and Promo Report Materialized View]
/**
 * @swagger
 * /mv/sample-and-promo-report/create:
 *   get:
 *     summary: Create Sample and Promo Report Materialized View
 *     description: Creates a materialized view from the sample_and_promo_report table.
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: Sample and Promo Report materialized view created successfully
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
 *                     message:
 *                       type: string
 *                       example: "Sample and Promo Report materialized view created successfully"
 *                     recordCount:
 *                       type: integer
 *                       example: 5000
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 */
router.get('/sample-and-promo-report/create', createSampleAndPromoReportMaterializedView);
//#endregion [Create Sample and Promo Report Materialized View]

//#region [Create Chemist Masters Materialized View]
/**
 * @swagger
 * /mv/chemist-masters/create:
 *   get:
 *     summary: Create Chemist Masters Materialized View
 *     description: Creates a materialized view from the chemist_masters table.
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: Chemist Masters materialized view created successfully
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
 *                     message:
 *                       type: string
 *                       example: "Chemist Masters materialized view created successfully"
 *                     recordCount:
 *                       type: integer
 *                       example: 5000
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 */
router.get('/chemist-masters/create', createChemistMastersMaterializedView);
//#endregion [Create Chemist Masters Materialized View]

//#region [Create Daily Call Detail Report Materialized View]
/**
 * @swagger
 * /mv/daily-call-detail-report/create:
 *   get:
 *     summary: Create Daily Call Detail Report Materialized View
 *     description: Creates a materialized view from the daily_call_detail_report table.
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: Daily Call Detail Report materialized view created successfully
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
 *                     message:
 *                       type: string
 *                       example: "Daily Call Detail Report materialized view created successfully"
 *                     recordCount:
 *                       type: integer
 *                       example: 8000
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 */
router.get('/daily-call-detail-report/create', createDailyCallDetailReportMaterializedView);
//#endregion [Create Daily Call Detail Report Materialized View]

//#region [Create Call and RCPA Status Report Materialized View]
/**
 * @swagger
 * /mv/call-and-rcpa-status-report/create:
 *   get:
 *     summary: Create Call and RCPA Status Report Materialized View
 *     description: Creates a materialized view from the call_and_rcpa_status_report table.
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: Call and RCPA Status Report materialized view created successfully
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
 *                     message:
 *                       type: string
 *                       example: "Call and RCPA Status Report materialized view created successfully"
 *                     recordCount:
 *                       type: integer
 *                       example: 3000
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 */
router.get('/call-and-rcpa-status-report/create', createCallAndRcpaStatusReportMaterializedView);
//#endregion [Create Call and RCPA Status Report Materialized View]

//#region [Create HCP Masters Materialized View]
/**
 * @swagger
 * /mv/hcp-masters/create:
 *   get:
 *     summary: Create HCP Masters Materialized View
 *     description: Creates a materialized view from the hcp_masters_s3 table.
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: HCP Masters materialized view created successfully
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
 *                     message:
 *                       type: string
 *                       example: "HCP Masters materialized view created successfully"
 *                     recordCount:
 *                       type: integer
 *                       example: 2000
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 */
router.get('/hcp-masters/create', createHcpMastersMaterializedView);
//#endregion [Create HCP Masters Materialized View]

//#region [Create Campaign Report Materialized View]
/**
 * @swagger
 * /mv/campaign-report/create:
 *   get:
 *     summary: Create Campaign Report Materialized View
 *     description: Creates a materialized view from the campaign_report_s3 table.
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: Campaign Report materialized view created successfully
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
 *                     message:
 *                       type: string
 *                       example: "Campaign Report materialized view created successfully"
 *                     recordCount:
 *                       type: integer
 *                       example: 2000
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 */
router.get('/campaign-report/create', createCampaignReportMaterializedView);
//#endregion [Create Campaign Report Materialized View]

//#region [Create RCPA Report Materialized View]
/**
 * @swagger
 * /mv/rcpa-report/create:
 *   get:
 *     summary: Create RCPA Report Materialized View
 *     description: Creates a materialized view from the rcpa_report_s3 table.
 *     tags:
 *       - Materialized View
 *     responses:
 *       200:
 *         description: RCPA Report materialized view created successfully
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
 *                     message:
 *                       type: string
 *                       example: "RCPA Report materialized view created successfully"
 *                     recordCount:
 *                       type: integer
 *                       example: 2500
 *                 requestId:
 *                   type: string
 *                   format: uuid
 *       500:
 *         description: Internal server error
 */
router.get('/rcpa-report/create', createRcpaReportMaterializedView);
//#endregion [Create RCPA Report Materialized View]
export default router;

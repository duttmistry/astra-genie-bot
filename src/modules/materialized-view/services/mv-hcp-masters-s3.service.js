/**
 * Materialized View Service for HCP Masters S3 Table
 * Creates materialized view for hcp_masters_s3 table
 */

import { sequelize } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';

//#region [CREATE MATERIALIZED VIEW FOR HCP MASTERS]

/**
 * Create materialized view for hcp_masters_s3 table
 * Creates mv_hcp_masters with all columns from the base table
 * @returns {Promise<Object>} Result object with success status and record count
 */
export const createHcpMastersS3MV = async () => {
  try {
    const mvName = `${env.DB_SCHEMA}.mv_hcp_masters`;

    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
        COALESCE(pc."EMP_DIVISION", h.emp_division) AS emp_division,
        pc."DIVISION_CODE" AS division_code,
        h.employee_cd,
        h.employee_name,
        h.emp_position_cd,
        h.emp_position,
        h.emp_hq_id,
        h.emp_hq_name,
        h.full_address,
        h.asm_emp_name,
        h.asm_alignment_id,
        h.asm_alignment_name,
        h.rsm_emp_name,
        h.rsm_alignment_id,
        h.rsm_alignment_name,
        h.cegedim_customer_id,
        h.drl_customer_oce_id,
        h.atf_id,
        h.aop_flag,
        h.doctor_name,
        h.classification_type,
        h.speciality_desc,
        h.segment_name,
        CASE
          WHEN h.brand_segmentation IS NULL THEN NULL
          ELSE array_to_string(
            ARRAY(
              SELECT b
              FROM unnest(string_to_array(h.brand_segmentation, ',')) AS b
              WHERE b IS NOT NULL AND btrim(b) <> ''
              ORDER BY btrim(b) ASC
            ),
            ','
          )
        END AS brand_segmentation,
        CASE
          WHEN h.activitytagging IS NULL THEN NULL
          ELSE array_to_string(
            ARRAY(
              SELECT a
              FROM unnest(string_to_array(h.activitytagging, ',')) AS a
              WHERE a IS NOT NULL AND btrim(a) <> ''
              ORDER BY btrim(a) ASC
            ),
            ','
          )
        END AS activitytagging,
        h.super_core_plus_flag,
        h.super_core_flag,
        h.digicx_flag,
        h.medvol_flag,
        h.pv_addition_flag,
        h.pv_frequency_flag,
        h.div_super_core_flag,
        h.div_super_core_star_flag,
        h.dsc_regain_flag,
        h.sog_flag,
        h.sog_hvi_flag,
        h.ready_kare_flag,
        h.asm_focused_flag,
        h.rsm_focused_flag,
        h.asm_top_50_flag,
        h.rsm_top_50_flag,
        h.tm_top_30_flag,
        h.top_70_hcp_compliance,
        h.crm_doc_flag,
        h.asm_top_n_flag,
        h.email,
        h.phone_number,
        h.city,
        h.state,
        h.locality_name,
        h.postal_code,
        h.time_key,
        h.vh_emp_name,
        h.row_fp,
        v."CLUSTER_ACTUAL" AS vertical,
        h.created_at,
        h.updated_at
      FROM ${env.DB_SCHEMA}.hcp_masters_s3 h
      LEFT JOIN LATERAL (
        SELECT "EMP_POSITION_CODE", "EMP_DIVISION", "DIVISION_CODE"
        FROM ${env.DB_SCHEMA}."PC_HIERARCHY"
        WHERE "EMP_POSITION_CODE" = h.emp_position_cd
          AND ("TIME_KEY" IS NULL OR "TIME_KEY" <= h.time_key)
        ORDER BY "TIME_KEY" DESC NULLS LAST, row_fp DESC NULLS LAST
        LIMIT 1
      ) pc ON true
      LEFT JOIN (
        SELECT "DIVISION_CODE", "CLUSTER_ACTUAL"
        FROM (
          SELECT "DIVISION_CODE", "CLUSTER_ACTUAL",
            ROW_NUMBER() OVER (
              PARTITION BY "DIVISION_CODE"
              ORDER BY "LOAD_DATE" DESC NULLS LAST,
                       "TIME_KEY"  DESC NULLS LAST
            ) AS rn
          FROM ${env.DB_SCHEMA}.gbq_vertical_division_mapping
        ) t
        WHERE rn = 1
      ) v
        ON (pc."DIVISION_CODE" IS NOT NULL AND pc."DIVISION_CODE"::text = v."DIVISION_CODE"::text)
        OR (pc."DIVISION_CODE" IS NULL AND h.emp_division::text = v."DIVISION_CODE"::text);
    `;

    await sequelize.query(sql);

    const [[{ count }]] = await sequelize.query(`SELECT COUNT(*)::int AS count FROM ${mvName}`);

    logger.info(`HCP Masters materialized view created successfully, records: ${count}`);

    await updateLastGbqSyncDate('hcp_masters_s3', 'hcp_masters');
    await invalidateCacheForReportKey('hcp_masters');

    return {
      success: true,
      message: 'HCP Masters materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    logger.error('Failed to create HCP Masters materialized view', {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: 'HCP Masters materialized view creation failed',
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [CREATE MATERIALIZED VIEW FOR HCP MASTERS]

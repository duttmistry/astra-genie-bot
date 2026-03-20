/**
 * Materialized View Service for Chemist Masters Table
 * Creates materialized view for chemist_masters_s3 table with all source columns
 */

import { sequelize } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import logger from '../../../utils/logger.js';
import { updateLastGbqSyncDate } from '../utils/mv-common.util.js';
import { invalidateCacheForReportKey } from '../../../services/request-cache.service.js';

//#region [CREATE MATERIALIZED VIEW FOR CHEMIST MASTERS]

/**
 * Create materialized view for chemist_masters_s3 table
 * Creates mv_chemist_masters with all columns from the source table
 * @returns {Promise<Object>} Result object with success status and record count
 */
export const createChemistMastersMV = async () => {
  try {
    const mvName = `${env.DB_SCHEMA}.mv_chemist_masters`;

    const sql = `
      DROP MATERIALIZED VIEW IF EXISTS ${mvName} CASCADE;

      CREATE MATERIALIZED VIEW ${mvName} AS
      SELECT
        f.time_key,
        f.emp_division,
        pc."DIVISION_CODE" AS division_code,
        f.employee_cd,
        f.employee_name,
        f.emp_position_code,
        f.emp_position,
        f.emp_hq_id,
        f.emp_hq_name,
        f.asm_emp_name,
        f.asm_alignment_id,
        f.asm_alignment_name,
        f.rsm_emp_name,
        f.rsm_alignment_id,
        f.rsm_alignment_name,
        f.chemist_id,
        f.chemist_name AS chemist_name,
        f.email        AS email,
        f.phone_number AS phone_number,
        f.address      AS address,
        f.city         AS city,
        f.state        AS state,
        f.postal_code  AS postal_code,
        f.row_fp,
        v."CLUSTER_ACTUAL" AS vertical,
        f.created_at,
        f.updated_at
      FROM ${env.DB_SCHEMA}.chemist_masters_s3 f
      LEFT JOIN LATERAL (
        SELECT "EMP_POSITION_CODE", "EMP_DIVISION", "DIVISION_CODE"
        FROM ${env.DB_SCHEMA}."PC_HIERARCHY"
        WHERE "EMP_POSITION_CODE" = f.emp_position_code
          AND ("TIME_KEY" IS NULL OR "TIME_KEY" <= f.time_key)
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
        OR (pc."DIVISION_CODE" IS NULL AND f.emp_division::text = v."DIVISION_CODE"::text);
    `;

    await sequelize.query(sql);

    const [[{ count }]] = await sequelize.query(`SELECT COUNT(*)::int AS count FROM ${mvName}`);

    console.log(`Chemist Masters materialized view created successfully, records: ${count}`);
    logger.info(`Chemist Masters materialized view created successfully, records: ${count}`);

    await updateLastGbqSyncDate('chemist_masters_s3', 'chemist_masters');
    await invalidateCacheForReportKey('chemist_masters');

    return {
      success: true,
      message: 'Chemist Masters materialized view created successfully',
      recordCount: count,
    };
  } catch (error) {
    console.error('Failed to create Chemist Masters materialized view', error);
    logger.error('Failed to create Chemist Masters materialized view', {
      error: error.message,
      stack: error.stack,
    });

    return {
      success: false,
      message: 'Chemist Masters materialized view creation failed',
      recordCount: 0,
      error: error.message,
    };
  }
};

//#endregion [CREATE MATERIALIZED VIEW FOR CHEMIST MASTERS]

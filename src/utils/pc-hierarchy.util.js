/**
 * PCHierarchy table uses uppercase column names in the DB.
 * Use this helper to get the DB column name (field) for a model attribute
 * so generated SQL uses the actual column (e.g. RSM_ALIGNMENT_ID) instead of attribute name.
 */
import db from '../models/index.js';

/** @param {string} attr - Model attribute name (e.g. rsm_alignment_id) */
export const getPCHierarchyField = (attr) => db.PCHierarchy.rawAttributes[attr]?.field ?? attr;

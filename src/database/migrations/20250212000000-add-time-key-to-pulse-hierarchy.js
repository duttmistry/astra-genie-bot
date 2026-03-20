'use strict';

/** @type {import('sequelize-cli').Migration} */
/**
 * Add time_key to hierarchy table.
 * pulse_hierarchy was replaced by PC_HIERARCHY; support both: if pulse_hierarchy exists add there,
 * otherwise add TIME_KEY to PC_HIERARCHY (if not already present).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'gg_india_sfe';

    const pulseResult = await queryInterface.sequelize.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema = :schema AND table_name = 'pulse_hierarchy'`,
      { replacements: { schema } }
    );
    const pulseExists = Array.isArray(pulseResult?.[0])
      ? pulseResult[0]
      : Array.isArray(pulseResult)
        ? pulseResult
        : [];

    if (pulseExists.length > 0) {
      await queryInterface.addColumn({ tableName: 'pulse_hierarchy', schema }, 'time_key', {
        type: Sequelize.DATE,
        allowNull: true,
      });
      return;
    }

    // pulse_hierarchy was dropped; add TIME_KEY to replacement table if it exists (e.g. PC_HIERARCHY / pc_hierarchy)
    const pcTablesResult = await queryInterface.sequelize.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = :schema AND LOWER(table_name) = 'pc_hierarchy'`,
      { replacements: { schema } }
    );
    const pcTables = Array.isArray(pcTablesResult?.[0])
      ? pcTablesResult[0]
      : Array.isArray(pcTablesResult)
        ? pcTablesResult
        : [];
    if (pcTables.length === 0) {
      // Neither pulse_hierarchy nor replacement table exists; no-op
      return;
    }

    const actualTableName = pcTables[0].table_name;
    const pcColsResult = await queryInterface.sequelize.query(
      `SELECT 1 FROM information_schema.columns WHERE table_schema = :schema AND table_name = :tname AND LOWER(column_name) = 'time_key'`,
      { replacements: { schema, tname: actualTableName } }
    );
    const pcCols = Array.isArray(pcColsResult?.[0])
      ? pcColsResult[0]
      : Array.isArray(pcColsResult)
        ? pcColsResult
        : [];
    if (pcCols.length === 0) {
      await queryInterface.addColumn(
        { tableName: actualTableName, schema },
        actualTableName === 'PC_HIERARCHY' ? 'TIME_KEY' : 'time_key',
        { type: Sequelize.DATE, allowNull: true }
      );
    }
  },

  async down(queryInterface, _Sequelize) {
    const schema = 'gg_india_sfe';

    const pulseResultDown = await queryInterface.sequelize.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema = :schema AND table_name = 'pulse_hierarchy'`,
      { replacements: { schema } }
    );
    const pulseExistsDown = Array.isArray(pulseResultDown?.[0])
      ? pulseResultDown[0]
      : Array.isArray(pulseResultDown)
        ? pulseResultDown
        : [];

    if (pulseExistsDown.length > 0) {
      await queryInterface.removeColumn({ tableName: 'pulse_hierarchy', schema }, 'time_key');
      return;
    }

    const pcTablesResultDown = await queryInterface.sequelize.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = :schema AND LOWER(table_name) = 'pc_hierarchy'`,
      { replacements: { schema } }
    );
    const pcTablesDown = Array.isArray(pcTablesResultDown?.[0])
      ? pcTablesResultDown[0]
      : Array.isArray(pcTablesResultDown)
        ? pcTablesResultDown
        : [];
    if (pcTablesDown.length === 0) return;

    const actualTableNameDown = pcTablesDown[0].table_name;
    const pcColsResultDown = await queryInterface.sequelize.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = :schema AND table_name = :tname AND LOWER(column_name) = 'time_key'`,
      { replacements: { schema, tname: actualTableNameDown } }
    );
    const pcColsDown = Array.isArray(pcColsResultDown?.[0])
      ? pcColsResultDown[0]
      : Array.isArray(pcColsResultDown)
        ? pcColsResultDown
        : [];
    if (pcColsDown.length > 0) {
      await queryInterface.removeColumn(
        { tableName: actualTableNameDown, schema },
        pcColsDown[0].column_name
      );
    }
  },
};

export const COMMON_FLAG_FIELDS = {
  SUPER_CORE_PLUS_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  SUPER_CORE_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  DIGICX_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  MEDVOL_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  PV_ADDITION_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  PV_FREQUENCY_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  DIV_SUPER_CORE_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  DIV_SUPER_CORE_STAR_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  DSC_REGAIN_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  SOG_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  SOG_HVI_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  READY_KARE_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  ASM_FOCUSED_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  RSM_FOCUSED_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  ASM_TOP_50_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  RSM_TOP_50_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  TM_TOP_30_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  CRM_DOC_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  ASM_TOP_N_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
  AOP_FLAG: {
    type: (DataTypes) => DataTypes.STRING(255),
    allowNull: true,
  },
};

export const COMMON_AUDIT_FIELDS = {
  created_at: {
    type: (DataTypes) => DataTypes.DATE,
    allowNull: false,
    defaultValue: (DataTypes) => DataTypes.NOW,
  },
  updated_at: {
    type: (DataTypes) => DataTypes.DATE,
    allowNull: false,
    defaultValue: (DataTypes) => DataTypes.NOW,
  },
};



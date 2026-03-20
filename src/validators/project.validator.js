/**
 * Project validation schemas using Joi
 */
import Joi from 'joi';

/**
 * Create project validation schema
 */
export const createProjectSchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.min': 'Project name must be at least 3 characters long',
    'string.max': 'Project name must not exceed 255 characters',
    'any.required': 'Project name is required',
  }),
  description: Joi.string().max(1000).allow(null, '').messages({
    'string.max': 'Description must not exceed 1000 characters',
  }),
});

/**
 * Update project validation schema
 */
export const updateProjectSchema = Joi.object({
  name: Joi.string().min(3).max(255).messages({
    'string.min': 'Project name must be at least 3 characters long',
    'string.max': 'Project name must not exceed 255 characters',
  }),
  description: Joi.string().max(1000).allow(null, '').messages({
    'string.max': 'Description must not exceed 1000 characters',
  }),
});

/**
 * Query parameters validation schema
 */
export const projectQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  ownerId: Joi.string().uuid().allow(''),
  search: Joi.string().max(255).allow(''),
  sortBy: Joi.string().valid('name', 'createdAt', 'updatedAt').default('createdAt'),
  sortOrder: Joi.string().valid('ASC', 'DESC').default('DESC'),
});


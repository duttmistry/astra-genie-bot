import logger from '../../../utils/logger.js';
import { errorResponse, successResponse } from '../../../utils/response.js';
import * as roleValidationService from '../services/role-validation.service.js';

export const IsUserInGbqPCHierarchy = async (req, res) => {
  try {
    const { email } = req.headers;

    if (!email) {
      return errorResponse(
        res,
        'Email header is required',
        400,
        'BAD_REQUEST',
        req.requestId,
        req
      );
    }

    const { role } = await roleValidationService.getPositionFromEmail(email);
    return res.status(200).json({
      path: req.originalUrl || req.path || null,
      success: true,
      data: {
        is_user_available: !!role,
        message: 'User found in hierarchy',
      },
      requestId: req.requestId,
    });
  } catch (error) {
    logger.error('Role validation error:', {
      error: error.message,
      stack: error.stack,
      requestId: req.requestId,
    });

    if (error.message === 'User not found in hierarchy') {
      return successResponse(
        res,
        {
          is_user_available: false,
          message: "We couldn't find your data. Please contact support for assistance.",
        },
        200,
        req.requestId,
        req
      );
    }

    return errorResponse(
      res,
      'Internal server error',
      500,
      'INTERNAL_ERROR',
      req.requestId,
      req
    );
  }
};

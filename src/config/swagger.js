/**
 * Swagger/OpenAPI configuration
 * Generates API documentation from JSDoc comments
 */
import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env.js';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Astra Genie Bot APIs',
      version: '1.0.0',
      description: 'Astra Genie Bot APIs - Production Ready',
      contact: {
        name: 'API Support',
      },
    },
    servers: [
      {
        url: `https://ffi-dev.mydrreddys.com/api/v1`,
        description: 'UAT server',
      },
      {
        url: `http://localhost:${env.PORT}`,
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./src/routes/*.js', './src/modules/**/controllers/**/*.js'],
};

export const swaggerSpec = swaggerJsdoc(options);

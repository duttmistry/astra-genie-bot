# Astra Genie Bot APIs

Production-ready Node.js API service for reading data from existing database views with pagination support. Built with Express.js, Sequelize ORM, and PostgreSQL.

## Features

- ✅ **Node.js 18+** with ES2022+ JavaScript (ESM modules)
- ✅ **Express.js** for HTTP server
- ✅ **Sequelize v6** with PostgreSQL dialect
- ✅ **Read-only APIs** with pagination (10 records per page)
- ✅ **Request Validation** using Joi
- ✅ **Structured Logging** with Winston
- ✅ **API Documentation** with Swagger/OpenAPI
- ✅ **Rate Limiting** and Security middleware
- ✅ **Docker Support** with docker-compose
- ✅ **Testing** with Jest and Supertest
- ✅ **Code Validation** script with pre-commit hooks
- ✅ **CI/CD Ready** with GitHub Actions

## Quick Start

### Prerequisites

- Node.js 18+ 
- PostgreSQL 12+
- Docker and Docker Compose (optional, for containerized setup)

### Using Docker Compose (Recommended)

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd astra-genie-bot/apis
   ```

2. **Setup environment file**
   ```bash
   # Option 1: Use the setup script (recommended)
   npm run setup:env
   
   # Option 2: Manual copy
   cp .env.sample .env
   ```
   
   Then edit `.env` with your database credentials and other settings.

3. **Start services**
   ```bash
   docker-compose up -d
   ```

4. **Access the application**
   - API: http://localhost:3027
   - API Docs: http://localhost:3027/api-docs
   - Health Check: http://localhost:3027/health

### Local Development Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Setup PostgreSQL database**
   ```bash
   # Ensure your database exists and contains the required views
   # The database views should already exist in the database
   # Current supported view: gg_india_sfe.vw_astra_report
   ```

3. **Setup environment file**
   ```bash
   # Option 1: Use the setup script
   npm run setup:env
   
   # Option 2: Manual copy
   cp .env.sample .env
   ```
   
   Then edit `.env` with your database credentials and other settings.

4. **Start development server**
   ```bash
   npm run dev
   ```

## Project Structure

```
apis/
├── src/
│   ├── config/           # Configuration files
│   │   ├── database.js   # Sequelize configuration
│   │   ├── env.js        # Environment validation
│   │   └── swagger.js    # Swagger/OpenAPI config
│   ├── modules/          # Feature modules
│   │   └── astra-report/ # Astra Report module
│   │       ├── controllers/  # Controllers
│   │       │   └── astra-report/  # Read controller
│   │       └── services/     # Service layer
│   ├── database/
│   │   └── migrations/  # Database migrations (empty - tables already exist)
│   ├── middleware/      # Express middleware
│   │   ├── errorHandler.js
│   │   ├── requestId.js
│   │   └── validator.js
│   ├── models/          # Sequelize models
│   │   └── AstraReport.js  # Astra Report model
│   ├── routes/          # API routes
│   │   └── astra-report.routes.js
│   ├── utils/           # Utility functions
│   │   ├── errors.js
│   │   ├── logger.js
│   │   └── response.js
│   └── server.js        # Application entry point
├── tests/               # Test files
│   ├── unit/           # Unit tests
│   └── integration/    # Integration tests
├── scripts/             # Utility scripts
│   ├── build.js        # Build script
│   └── docker-entrypoint.js
├── logs/               # Application logs
├── docker-compose.yml
├── Dockerfile
└── package.json
```

## Environment Variables

### Setup

1. **Copy the sample file:**
   ```bash
   cp .env.sample .env
   ```

2. **Edit `.env` with your configuration:**
   - Update database credentials
   - Generate strong JWT secrets for production
   - Configure CORS origins
   - Set up optional services (S3, Redis, Sentry)

### Required Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment (development/test/staging/production) | `development` |
| `PORT` | Server port | `3027` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | Database name | (required) |
| `DB_USER` | Database user | (required) |
| `DB_PASSWORD` | Database password | (required) |

### Optional Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `API_VERSION` | API version prefix | `v1` |
| `CORS_ORIGIN` | Allowed CORS origins (comma-separated) | `http://localhost:3000` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window (ms) | `900000` (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window | `100` |
| `UPLOAD_DIR` | File upload directory | `uploads` |
| `MAX_FILE_SIZE` | Max file size (bytes) | `5242880` (5MB) |
| `ALLOWED_FILE_TYPES` | Allowed MIME types | `image/jpeg,image/png,image/gif` |
| `LOG_LEVEL` | Logging level | `info` |
| `SENTRY_DSN` | Sentry error tracking | (empty) |
| `REDIS_HOST` | Redis host | `localhost` |
| `REDIS_PORT` | Redis port | `6379` |
| `AWS_S3_BUCKET` | S3 bucket for file storage | (empty) |

**⚠️ Security Notes:**
- Never commit `.env` to version control (already in `.gitignore`)
- Use `.env.sample` as a template
- Use strong database credentials in production
- Configure CORS origins appropriately for your environment

See `.env.sample` for all available options and detailed comments.

### API Documentation

- `GET /api-docs` - Swagger UI (available at http://localhost:3027/api-docs)
- `GET /api-docs.json` - OpenAPI JSON spec
- `GET /health` - Health check endpoint

## API Endpoints

### Astra Reports

#### Get All Astra Reports (Paginated)

```http
GET /api/v1/astra-reports?page=1&limit=10
```

**Query Parameters:**
- `page` (integer, default: 1) - Page number
- `limit` (integer, default: 10) - Records per page (max: 100)
- `search` (string, optional) - Search term (searches across name, division, KPI fields)
- `sortBy` (string, default: `timeKey`) - Field to sort by (use camelCase attribute names)
- `sortOrder` (string, default: `DESC`) - Sort order (`ASC` or `DESC`)
- `timeKey` (date, optional) - Filter by time key (YYYY-MM-DD format)
- `divisionCode` (string, optional) - Filter by division code
- `state` (string, optional) - Filter by state
- `vertical` (string, optional) - Filter by vertical
- `psrEmpId` (integer, optional) - Filter by PSR employee ID
- `currentFlg` (string, optional) - Filter by current flag

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "timeKey": "2024-01-01",
      "psrPositionId": 123,
      "psrPositionName": "PSR Position",
      "psrEmpId": 456,
      "psrName": "John Doe",
      ...
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10,
    "hasNext": true,
    "hasPrev": false
  },
  "requestId": "uuid"
}
```

## Database

**Note:** This project reads from existing database views. No migrations or seeders are required. The database views should already exist in your PostgreSQL database.

### Supported Views

- `gg_india_sfe.vw_astra_report` - Astra Report view containing sales force effectiveness data

### Database Schema

The view is located in the `gg_india_sfe` schema and contains fields for:
- Time-based reporting (time_key)
- Employee hierarchy (PSR, ASM, RSM, SM, NSM, DH, VH)
- Division and geographic information
- KPI metrics and business indicators
- Cohort and role information

## Testing

### Run All Tests

```bash
npm test
```

### Run Unit Tests Only

```bash
npm run test:unit
```

### Run Integration Tests Only

```bash
npm run test:integration
```

### Watch Mode

```bash
npm run test:watch
```

### Test Coverage

Coverage reports are generated in the `coverage/` directory after running tests.

## Adding New Endpoints

To add new read-only endpoints for additional database views:

1. **Create a new model** in `src/models/` for the database view
2. **Create a service** in `src/modules/[module-name]/services/` with pagination logic
3. **Create a controller** in `src/modules/[module-name]/controllers/` for the GET endpoint
4. **Create routes** in `src/routes/` and register in `src/routes/index.js`
5. **Update models/index.js** to export the new model

Follow the existing `astra-report` module structure as a reference.

## Building for Production

### Build Script

```bash
# Build for specific environment
npm run build production
npm run build staging
npm run build development
```

The build script validates the environment and prepares the application. For ESM projects, no transpilation is needed.

### Production Deployment

1. **Set environment variables** in your deployment platform
   - Configure database connection details
   - Set appropriate CORS origins
   - Configure logging level
2. **Build the application**
   ```bash
   npm run build production
   ```
3. **Start the server**
   ```bash
   npm start
   ```
   
   **Note:** No migrations needed as this project reads from existing database views.

### Docker Deployment

```bash
# Build Docker image
docker build -t astra-genie-api .

# Run container
docker run -p 3027:3027 \
  -e NODE_ENV=production \
  -e DB_HOST=your-db-host \
  -e DB_NAME=your-database \
  -e DB_USER=your-db-user \
  -e DB_PASSWORD=your-db-password \
  astra-genie-api
```

The Dockerfile includes:
- Multi-stage build
- Health checks
- Non-root user for security
- Production optimizations

## Development

### Code Quality

### Linting and Formatting

```bash
# Lint code
npm run lint

# Fix linting issues
npm run lint:fix

# Format code
npm run format
```

### Code Validation

The project includes a comprehensive code validation script that checks:

- ✅ Service methods return promises (Promise.resolve/reject)
- ✅ Try-catch blocks in async functions
- ✅ Module structure compliance
- ✅ Duplicate code detection
- ✅ Unhandled promises
- ✅ Import validation
- ✅ ESLint compliance

```bash
# Run code validation
npm run validate

# Run validation before commit (includes linting)
npm run precommit
```

The validation script will:
- Check all service methods return promises
- Verify try-catch blocks in async functions
- Validate module structure follows standards
- Detect duplicate code patterns
- Check for unhandled promises
- Validate import paths
- Run ESLint

**See [CODE_STANDARDS.md](./CODE_STANDARDS.md) for detailed coding standards.**

### Pre-commit Hook

The project includes a pre-commit hook that runs validation automatically:

```bash
# Make pre-commit hook executable (Linux/Mac)
chmod +x .husky/pre-commit
```

The hook will prevent commits if:
- Code validation fails
- Linting errors are found

To skip the hook (not recommended):
```bash
git commit --no-verify
```

### CI/CD Integration

The validation script is integrated into CI/CD via GitHub Actions (`.github/workflows/validate.yml`). It automatically runs on:
- Push to main/develop branches
- Pull requests to main/develop branches

The CI pipeline checks:
- Code validation
- Linting
- Tests

### Adding New Modules

Follow the [Module Generation](#module-generation) guide above for step-by-step instructions on creating a new module with controllers, services, validators, and routes.

## Architecture

### Modular Architecture

- **Modules** → Feature-based organization (users, projects, etc.)
  - **Controllers** → Handle HTTP requests/responses, business logic validation (separate files per CRUD operation)
  - **Services** → Data access layer, promise-based operations (must return Promise.resolve/reject)
- **Routes** → Define API endpoints and middleware
- **Models** → Sequelize ORM models
- **Middleware** → Request processing (auth, validation, error handling)

### Response Format

All API responses follow a standard format:

**Success:**
```json
{
  "success": true,
  "data": { ... },
  "requestId": "uuid"
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "message": "Error message",
    "code": "ERROR_CODE"
  },
  "requestId": "uuid"
}
```

**Paginated:**
```json
{
  "success": true,
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10,
    "hasNext": true,
    "hasPrev": false
  },
  "requestId": "uuid"
}
```

## Security Features

- ✅ Helmet.js for security headers
- ✅ CORS with whitelist configuration
- ✅ Rate limiting
- ✅ JWT token expiration and rotation
- ✅ Password hashing with bcrypt
- ✅ Input validation and sanitization
- ✅ SQL injection protection (Sequelize)
- ✅ XSS protection

## Logging

Logs are written to:
- Console (development)
- `logs/app.log` (all logs)
- `logs/error.log` (errors only)

Log levels: `error`, `warn`, `info`, `debug`

## Monitoring

### Health Check

The `/api/health` endpoint provides:
- Service status
- Database connectivity
- Uptime
- Environment information

### Metrics (Stub)

A placeholder for Prometheus metrics is available at `/api/metrics` (to be implemented).

### Sentry Integration

Configure `SENTRY_DSN` in `.env` to enable error tracking (placeholder ready).

## Troubleshooting

### Database Connection Issues

1. Verify PostgreSQL is running
2. Check database credentials in `.env`
3. Ensure the database exists and contains the required views
4. Verify schema `gg_india_sfe` exists and contains `vw_astra_report` view
5. Check network connectivity to database server
6. Verify database user has SELECT permissions on the views

### Port Already in Use

Change `PORT` in `.env` or kill the process using the port.

## API Testing

### Using Postman

A Postman collection is available in the repository:
- Import `Astra_Reports_API.postman_collection.json` into Postman
- Update the base URL if needed (default: `http://localhost:3027`)
- Test all endpoints with various query parameters

### Example cURL Requests

```bash
# Basic request
curl "http://localhost:3027/api/v1/astra-reports?page=1&limit=10"

# With search
curl "http://localhost:3027/api/v1/astra-reports?page=1&limit=10&search=John"

# With filters
curl "http://localhost:3027/api/v1/astra-reports?page=1&limit=10&state=Maharashtra&divisionCode=DIV001"

# With sorting
curl "http://localhost:3027/api/v1/astra-reports?page=1&limit=10&sortBy=timeKey&sortOrder=DESC"
```

## Monitoring and Health Checks

### Health Check Endpoint

```bash
GET /health
```

Returns:
- Service status
- Database connectivity
- Uptime information
- Environment details

### Logging

Logs are written to:
- Console (development)
- `logs/app.log` (all logs)
- `logs/error.log` (errors only)

Log levels: `error`, `warn`, `info`, `debug`

## Support

For issues and questions, please contact the development team or open an issue in the repository.

---

**Astra Genie Bot APIs - Production Ready**


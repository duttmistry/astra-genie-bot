# Export Queue System Documentation

## Overview

This document describes the **Durable Export Queue System** implemented for handling heavy Excel export jobs in the Astra Genie API. The system ensures that export requests are processed asynchronously with crash recovery, memory optimization, and smart timeout handling.

---

## Table of Contents

1. [Problem Statement](#problem-statement)
2. [Solution Architecture](#solution-architecture)
3. [Key Features](#key-features)
4. [System Components](#system-components)
5. [API Endpoints](#api-endpoints)
6. [Request Flow](#request-flow)
7. [Database Schema](#database-schema)
8. [Memory Management](#memory-management)
9. [Error Handling](#error-handling)
10. [Performance Metrics](#performance-metrics)
11. [Configuration](#configuration)

---

## Problem Statement

### Challenges Addressed

1. **Heavy Excel Exports**: Generating Excel files with 23,000+ rows and 100+ columns is CPU and memory intensive
2. **Concurrent Requests**: Multiple users triggering exports simultaneously
3. **API Blocking**: Long-running exports blocking other API requests
4. **Memory Issues**: JavaScript heap out of memory errors with large datasets
5. **Crash Recovery**: Need to resume jobs after server restarts
6. **User Experience**: Users waiting for long-running exports

### Requirements

- ✅ Process exports asynchronously without blocking API
- ✅ Limit concurrent exports to prevent memory exhaustion
- ✅ Persist job state for crash recovery
- ✅ Optimize memory usage for large datasets
- ✅ Smart timeout: return file if ready within 20 seconds, otherwise return job_id

---

## Solution Architecture

### High-Level Design

```
┌─────────────┐
│   Client    │
│  Request    │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────┐
│   API Controller (V3/V4 Endpoint)   │
│  - Determine user role (ADMIN/GBQ)  │
│  - Enqueue job with priority        │
│  - Wait up to 20s for completion    │
│  - Return file OR job_id            │
└──────┬──────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────┐
│   Export Queue Service              │
│  - Job status management            │
│  - Worker pool coordination         │
└──────┬──────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────┐
│   Worker Pool Manager               │
│  - Priority-based scheduling        │
│  - Admin queue (2 workers reserved) │
│  - General queue (3 workers)        │
│  - Parallel job execution           │
└──────┬──────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────┐
│   Worker Threads (Parallel)         │
│  - Role resolution                  │
│  - Database queries (chunked)       │
│  - Excel generation (streaming)      │
└──────┬──────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────┐
│   Database                          │
│  - Job persistence                  │
│  - Export data (materialized views) │
│  - Site settings (worker config)    │
└─────────────────────────────────────┘
```

---

## Key Features

### 1. **Durable Job Queue**

- Database-backed job persistence
- Automatic crash recovery on server restart
- Job status tracking (queued → running → completed/failed)

### 2. **Priority-Based Worker Pool**

- Configurable worker allocation (via site settings)
  - Admin-reserved workers: 2 (default)
  - General workers: 3 (default)
- Priority scheduling:
  - Admin jobs use admin workers ONLY (no fallback)
  - General jobs use general workers
  - Admin workers can help general jobs when idle
- Parallel job execution (multiple workers run simultaneously)
- FIFO ordering within each priority queue

### 3. **Memory Optimization**

- Database chunking (25,000 rows per chunk)
- ExcelJS streaming writer
- Aggressive garbage collection hints
- Worker threads to isolate heavy processing

### 4. **Smart Timeout**

- Waits up to 20 seconds for job completion
- Returns file directly if ready within timeout
- Returns job_id for async status checking if timeout exceeded

### 5. **Comprehensive Logging**

- Colored timing logs for easy debugging
- Memory usage tracking
- Performance metrics at each stage

---

## System Components

### 1. Database Model (`ExportJob`)

**Location**: `src/models/ExportJob.js`

**Schema**:

```javascript
{
  job_id: UUID (Primary Key),
  status: ENUM('queued', 'running', 'completed', 'failed'),
  payload: JSONB {
    email: string,
    month: string,
    userId: string,
    requestStart: timestamp
  },
  file_path: string (nullable),
  file_name: string (nullable),
  error_message: string (nullable),
  created_at: timestamp,
  updated_at: timestamp
}
```

### 2. Export Queue Service

**Location**: `src/services/export-queue.service.js`

**Key Functions**:

- `enqueueExportJob(payload)` - Creates job and adds to priority queue
- `executeExportJob(jobId, workerId)` - Processes job using worker thread
- `replayPendingJobs()` - Recovers jobs on server startup
- `getJobStatus(jobId)` - Returns current job status
- `getQueueStats()` - Returns queue statistics

**Worker Pool Integration**:

- Jobs are routed to admin or general queue based on `payload.isAdmin`
- Worker pool manager handles job assignment and parallel execution

### 3. Worker Pool Manager

**Location**: `src/services/worker-pool.service.js`

**Key Features**:

- Priority-based job scheduling
- Two queues: `adminQueue` and `generalQueue`
- Configurable worker counts (via site settings)
- Parallel job execution (multiple workers run simultaneously)
- Thread-safe dispatcher with lock mechanism

**Scheduling Rules**:

1. Admin jobs → Admin workers ONLY (no fallback to general workers)
2. Admin jobs wait in queue if admin workers are busy
3. General jobs → General workers (if no admin jobs waiting)
4. General jobs → Admin workers (if admin workers idle and no admin jobs waiting)

**Configuration (Site Settings)**:

- Key: `worker_pool_admin_workers` (default: 2)
- Key: `worker_pool_general_workers` (default: 3)

### 4. Worker Thread

**Location**: `src/workers/export.worker.js`

**Responsibilities**:

1. Resolve user role and hierarchy
2. Fetch report data from database (chunked)
3. Fetch Astra SFE keys
4. Generate Excel file using streaming writer
5. Update job status in database

**Memory Management**:

- Processes data in chunks
- Uses streaming Excel writer
- Explicit garbage collection hints
- Clears large data references after processing

### 5. Excel Export Utility

**Location**: `src/utils/exportAstraReportToExcel.util.js`

**Features**:

- Streaming workbook writer (ExcelJS)
- Multi-sheet support (role-wise)
- Memory-efficient row processing
- Supports both file-only and HTTP streaming modes

### 6. API Controller

**Location**: `src/modules/astra-report/controllers/astra-report/read.controller.js`

**Endpoints**:

- `GET /api/v1/astra-reports/v3` (file download)
- `GET /api/v1/astra-reports/v4` (SharePoint upload)

**Behavior**:

1. Determines user role (ADMIN or GBQ)
2. Enqueues export job with `isAdmin` flag in payload
3. Polls job status every 500ms for up to 20 seconds
4. Returns file if completed within timeout
5. Returns job_id if timeout exceeded

---

## API Endpoints

### 1. Create Export Job (V3)

**Endpoint**: `GET /api/v1/astra-reports/v3`

**Headers**:

- `email`: User email (required)
- `month`: Month filter (optional)

**Response (File - if completed < 20s)**:

```
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="astra_report_xxx.xlsx"
[Binary Excel file data]
```

**Response (Job ID - if timeout exceeded)**:

```json
{
  "success": true,
  "data": {
    "job_id": "uuid-here",
    "status": "queued|running",
    "message": "Export job is still processing. Use the job_id to check status."
  },
  "requestId": "request-id"
}
```

**Status Codes**:

- `200` - File returned directly
- `202` - Job queued, use job_id to check status
- `400` - Missing email
- `404` - Job not found
- `500` - Server error

### 2. Get Job Status

**Endpoint**: `GET /api/v1/export-jobs/:jobId`

**Response**:

```json
{
  "success": true,
  "data": {
    "job_id": "uuid",
    "status": "queued|running|completed|failed",
    "file_path": "/path/to/file.xlsx",
    "file_name": "astra_report_xxx.xlsx",
    "error_message": null,
    "created_at": "2026-01-08T...",
    "updated_at": "2026-01-08T..."
  }
}
```

### 3. Download Export File

**Endpoint**: `GET /api/v1/export-jobs/:jobId/download`

**Response**: Binary Excel file download

### 4. Queue Statistics

**Endpoint**: `GET /api/v1/export-jobs/stats`

**Response**:

```json
{
  "success": true,
  "data": {
    "queue": {
      "totalWorkers": 5,
      "adminWorkers": {
        "total": 2,
        "busy": 1,
        "idle": 1
      },
      "generalWorkers": {
        "total": 3,
        "busy": 2,
        "idle": 1
      },
      "queues": {
        "admin": 0,
        "general": 3
      },
      "activeJobs": 3,
      "configuration": {
        "adminWorkerCount": 2,
        "generalWorkerCount": 3
      },
      "activeWorkers": 3
    },
    "memory": {
      "heapUsedMB": "123.45",
      "heapTotalMB": "234.56",
      "rssMB": "567.89"
    },
    "timestamp": "2026-01-08T..."
  }
}
```

---

## Request Flow

### Scenario 1: Fast Export (< 20 seconds)

```
1. Client → GET /api/v1/astra-reports/v3
2. Controller → Enqueue job
3. Controller → Poll job status (every 500ms)
4. Worker → Process export (completes in 15s)
5. Controller → Detect completion
6. Controller → Read file from disk
7. Controller → Return file bytes to client
   ✅ Client receives file directly
```

### Scenario 2: Slow Export (> 20 seconds)

```
1. Client → GET /api/v1/astra-reports/v3
2. Controller → Enqueue job
3. Controller → Poll job status (every 500ms)
4. Controller → 20 seconds elapsed
5. Controller → Return job_id to client
   ✅ Client receives job_id
6. Worker → Continue processing (completes in 45s)
7. Client → Poll /api/v1/export-jobs/:jobId
8. Client → Download file when status = "completed"
```

### Scenario 3: Server Restart

```
1. Server starts
2. replayPendingJobs() called
3. Query DB for jobs with status IN ('queued', 'running')
4. Reset 'running' jobs to 'queued' (they may have crashed)
5. Re-enqueue all pending jobs
6. Queue processes jobs in order
   ✅ No jobs lost on restart
```

---

## Database Schema

### Migration File

**Location**: `src/database/migrations/20260108111924-create-export-job.js`

**Table**: `export_jobs`

```sql
CREATE TABLE "gg_india_sfe"."export_jobs" (
  "job_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "status" VARCHAR(20) NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  "payload" JSONB NOT NULL,
  "file_path" VARCHAR(500),
  "file_name" VARCHAR(255),
  "error_message" TEXT,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**Indexes**:

- Primary key on `job_id`
- Index on `status` for querying pending jobs

---

## Memory Management

### Strategies Implemented

1. **Database Chunking**
   - Fetches data in chunks of 25,000 rows
   - Processes chunks incrementally
   - Prevents loading all data into memory at once

2. **ExcelJS Streaming Writer**
   - Uses `ExcelJS.stream.xlsx.WorkbookWriter`
   - Writes directly to file stream
   - Doesn't keep entire workbook in memory

3. **Worker Threads**
   - Isolates heavy processing from main thread
   - Prevents blocking API requests
   - Separate memory space

4. **Garbage Collection Hints**
   - Explicit `global.gc()` calls after large operations
   - Yields to event loop to allow GC
   - Clears large data references

5. **Node.js Heap Configuration**
   ```json
   {
     "scripts": {
       "start": "NODE_OPTIONS='--max-old-space-size=8192 --expose-gc' node src/server.js"
     }
   }
   ```

   - 8GB heap size
   - Manual GC enabled

### Memory Flow

```
Request → Enqueue (minimal memory)
         ↓
Worker Thread → Fetch chunk 1 (5MB)
         ↓
         Process chunk 1 → Write to Excel → Clear chunk 1
         ↓
         Fetch chunk 2 (5MB)
         ↓
         Process chunk 2 → Write to Excel → Clear chunk 2
         ↓
         ... (repeat for all chunks)
         ↓
Complete → File saved → Clear all references → GC
```

---

## Error Handling

### Error Scenarios

1. **Job Not Found**
   - Returns 404 with error message
   - Logs error for debugging

2. **Job Failed**
   - Status updated to 'failed' in database
   - Error message stored in `error_message` field
   - Returns error response to client

3. **Worker Thread Errors**
   - Caught in worker error handler
   - Job status updated to 'failed'
   - Error logged with stack trace

4. **File Read Errors**
   - If file read fails after job completion, falls back to returning job_id
   - Logs error for investigation

5. **Database Errors**
   - Transaction rollback on failures
   - Error logged with context
   - Job status updated appropriately

### Error Response Format

```json
{
  "success": false,
  "error": "Error message here",
  "code": "ERROR_CODE",
  "requestId": "request-id"
}
```

---

## Performance Metrics

### Timing Logs

The system includes comprehensive colored timing logs:

**Cyan** - Request/Enqueue:

```
[EXPORT_TIMING][V3] Request received and job enqueued
```

**Magenta** - Queue Processing:

```
[EXPORT_TIMING][QUEUE] Job starting in worker thread
```

**Yellow** - Worker Steps:

```
[EXPORT_TIMING][WORKER] Role resolved in 234 ms
[EXPORT_TIMING][WORKER] Data fetched in 3456 ms
[EXPORT_TIMING][WORKER] KPI keys fetched in 123 ms
[EXPORT_TIMING][WORKER] Excel generated in 12345 ms
```

**Green** - Completion:

```
[EXPORT_TIMING][WORKER] Excel generated in 12345 ms, total 16.2 s
[EXPORT_TIMING][V3] Job completed within timeout, returning file
```

### Typical Performance

- **Small exports (< 1,000 rows)**: 2-5 seconds
- **Medium exports (1,000-10,000 rows)**: 5-15 seconds
- **Large exports (10,000-25,000 rows)**: 15-30 seconds
- **Very large exports (> 25,000 rows)**: 30-60+ seconds

### Memory Usage

- **Idle**: ~100-200 MB
- **Processing (chunked)**: ~500-800 MB
- **Peak (without chunking)**: > 2GB (causes OOM)

---

## Configuration

### Environment Variables

No additional environment variables required. Uses existing database configuration.

### Worker Pool Configuration

**Location**: Site Settings (database)

Configure worker counts via site settings table:

**Site Settings Keys**:

- `worker_pool_admin_workers` - Number of admin-reserved workers (default: 2)
- `worker_pool_general_workers` - Number of general workers (default: 3)

**Example**:

```sql
INSERT INTO site_settings (key, value, information, section) VALUES
('worker_pool_admin_workers', '2', 'Number of workers reserved for admin jobs', 'worker_pool'),
('worker_pool_general_workers', '3', 'Number of workers for general jobs', 'worker_pool');
```

**Configuration Loading**:

- Configuration is loaded from site settings on server startup
- Use `workerPool.reloadConfiguration()` to reload at runtime
- Defaults are used if site settings are not found

**Total Workers**: `admin_workers + general_workers` (e.g., 2 + 3 = 5 total)

### Chunk Size

**Location**: `src/workers/export.worker.js`

```javascript
{ useChunking: true, chunkSize: 25000 }  // Adjust based on data size
```

### Timeout

**Location**: `src/modules/astra-report/controllers/astra-report/read.controller.js`

```javascript
const TIMEOUT_MS = 20000; // 20 seconds
```

---

## File Structure

```
src/
├── models/
│   ├── ExportJob.js                    # Database model
│   └── SiteSettings.js                 # Site settings model
├── database/
│   └── migrations/
│       ├── 20260108111924-create-export-job.js
│       └── 20251229051226-create-site-setting.js
├── services/
│   ├── export-queue.service.js         # Queue management
│   └── worker-pool.service.js          # Worker pool manager
├── workers/
│   └── export.worker.js                # Worker thread
├── utils/
│   └── exportAstraReportToExcel.util.js # Excel generation
├── modules/
│   ├── astra-report/
│   │   └── controllers/
│   │       └── astra-report/
│   │           ├── read.controller.js  # V3/V4 endpoints
│   │           └── export-job.controller.js # Status/download endpoints
│   └── site-settings/
│       └── services/
│           └── site-setting.service.js # Site settings service
└── routes/
    ├── astra-report.routes.js          # V3/V4 routes
    ├── export-job.routes.js            # Job management routes
    └── site-settings.routes.js         # Site settings routes
```

---

## Testing

### Manual Testing

1. **Fast Export Test**:

   ```bash
   curl -H "email: user@example.com" http://localhost:3000/api/v1/astra-reports/v3
   # Should return file if < 20s, or job_id if > 20s
   ```

2. **Status Check**:

   ```bash
   curl http://localhost:3000/api/v1/export-jobs/{jobId}
   ```

3. **Download File**:

   ```bash
   curl http://localhost:3000/api/v1/export-jobs/{jobId}/download -o report.xlsx
   ```

4. **Queue Stats**:
   ```bash
   curl http://localhost:3000/api/v1/export-jobs/stats
   ```

### Monitoring

- Check logs for timing information
- Monitor memory usage via `/stats` endpoint
- Watch for failed jobs in database
- Track queue size and active jobs

---

## Troubleshooting

### Common Issues

1. **Jobs stuck in "running" status**
   - Check worker thread logs
   - Verify database connection
   - Check for memory issues

2. **Memory errors**
   - Reduce chunk size
   - Increase Node.js heap size
   - Check for memory leaks

3. **Slow exports**
   - Check database query performance
   - Verify materialized views are refreshed
   - Monitor network latency

4. **Files not found**
   - Check file permissions
   - Verify exports directory exists
   - Check disk space

---

## Priority-Based Worker Pool

### Overview

The system uses a priority-based worker pool to ensure admin requests are processed with higher priority while maintaining fair processing for general users.

### Worker Allocation

**Admin Workers (Reserved)**:

- Dedicated workers for admin requests
- Admin jobs ONLY use admin workers (no fallback)
- Admin jobs wait in queue if all admin workers are busy
- Can process general jobs when idle (if no admin jobs waiting)

**General Workers**:

- Handle general user requests
- Never process admin jobs if admin jobs are waiting (prevents starvation)
- Work in parallel with other general workers

### Scheduling Rules

1. **Admin jobs → Admin workers** (highest priority)
   - Admin jobs are assigned to available admin workers immediately
   - If all admin workers are busy, admin jobs wait in queue

2. **General jobs → General workers**
   - General jobs are processed by general workers
   - Only processes if no admin jobs are waiting (prevents starvation)

3. **General jobs → Admin workers** (resource utilization)
   - Admin workers can help with general jobs
   - Only when admin workers are idle AND no admin jobs are waiting
   - Improves overall system throughput

### Parallel Execution

Multiple workers run jobs simultaneously:

- If 5 admin jobs and 2 admin workers: 2 run in parallel, 3 wait
- If 5 general jobs and 3 general workers: 3 run in parallel, 2 wait
- If 5 admin + 5 general jobs: 2 admin jobs run, 3 general jobs run (all in parallel)

### Configuration

Worker counts are configured via site settings:

- `worker_pool_admin_workers`: Number of admin workers (default: 2)
- `worker_pool_general_workers`: Number of general workers (default: 3)

Configuration is loaded on server startup and can be reloaded at runtime.

## Future Enhancements

Potential improvements:

1. **Retry Logic**: Automatic retry for failed jobs
2. **Job Cancellation**: Ability to cancel running jobs
3. **Email Notifications**: Notify users when export completes
4. **S3 Storage**: Store files in S3 instead of local disk
5. **Dynamic Scaling**: Adjust worker counts based on load
6. **Job Priority Levels**: Multiple priority levels within admin/general queues

---

## Conclusion

The Export Queue System provides a robust, scalable solution for handling heavy Excel exports while maintaining API responsiveness and ensuring data durability. The smart timeout feature optimizes user experience by returning files directly when possible, while falling back to async processing for longer operations.

---

**Last Updated**: January 8, 2026  
**Version**: 1.0  
**Author**: Development Team

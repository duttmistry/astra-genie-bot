# Export Job Status Flow & Concurrency Explanation

## Status Flow

The export job system uses granular status tracking to show exactly what's happening at each stage:

### Status Values

1. **`queued`** - Job is waiting in the queue
   - Created when request is received
   - Stays in this status until queue picks it up (respects concurrency limit)

2. **`processing`** - Job is being processed
   - Set when queue actually starts processing the job
   - Covers: role resolution, data fetching, KPI keys fetching

3. **`generating_file`** - Excel file is being generated
   - Set when Excel generation starts
   - This is the most time-consuming step

4. **`completed`** - Job completed successfully
   - File is ready for download

5. **`failed`** - Job failed
   - Error message stored in `error_message` field

### Status Transition Flow

```
Request → queued → processing → generating_file → completed
                                    ↓
                                 failed (if error)
```

## Concurrency Control

### Current Configuration

```javascript
const exportQueue = new PQueue({
  concurrency: 1,  // Only 1 job processes at a time
  timeout: 3600000,
  throwOnTimeout: true
});
```

### How It Works

1. **Jobs are created with status `queued`**
   - Multiple requests can create multiple queued jobs
   - All jobs remain in `queued` status until queue picks them up

2. **Queue processes jobs one at a time**
   - With `concurrency: 1`, only ONE job can be in `processing`/`generating_file` at a time
   - Other jobs wait in `queued` status

3. **Status updates happen at each stage**:
   - `queued` → `processing` (when queue picks up job)
   - `processing` → `generating_file` (when Excel generation starts)
   - `generating_file` → `completed` (when file is ready)

### Example Scenario

**Request 1** (at 0s):
- Status: `queued` → `processing` → `generating_file` → `completed`
- Starts immediately

**Request 2** (at 2s):
- Status: `queued` (waits) → `queued` (still waiting) → `processing` (after Request 1 completes)
- Waits until Request 1 finishes

**Request 3** (at 5s):
- Status: `queued` (waits) → `queued` (still waiting) → `processing` (after Request 2 completes)
- Waits until Request 2 finishes

### Why Concurrency = 1?

- **Memory Management**: Each export with 23k rows creates millions of objects
- **Prevents OOM**: Processing one at a time prevents memory exhaustion
- **Stability**: Ensures each job completes successfully without resource contention

### Increasing Concurrency

If you have more server resources (more RAM, better CPU), you can increase concurrency:

```javascript
const exportQueue = new PQueue({
  concurrency: 2,  // Process 2 jobs at a time
  // ... rest of config
});
```

**Considerations**:
- Each job uses ~500-800 MB during processing
- With concurrency = 2, you need ~1.5-2 GB available
- Monitor memory usage via `/api/v1/export-jobs/stats`

## Database Status Tracking

### Status Updates in Database

Status is updated in the database at these points:

1. **Job Creation**: `status = 'queued'`
2. **Queue Pickup**: `status = 'processing'` (when p-queue starts processing)
3. **Excel Generation Start**: `status = 'generating_file'` (from worker thread)
4. **Completion**: `status = 'completed'` (from worker thread)
5. **Failure**: `status = 'failed'` (from worker thread or error handler)

### Querying Status

```sql
-- See all queued jobs (waiting)
SELECT * FROM export_jobs WHERE status = 'queued';

-- See currently processing job
SELECT * FROM export_jobs WHERE status = 'processing';

-- See job generating file
SELECT * FROM export_jobs WHERE status = 'generating_file';

-- See all active jobs (not completed/failed)
SELECT * FROM export_jobs WHERE status IN ('queued', 'processing', 'generating_file');
```

## Troubleshooting

### All Jobs Show "running" Status

**Problem**: This was the original issue - jobs were being set to "running" too early.

**Solution**: 
- Status now updates to `processing` only when queue actually picks up the job
- Jobs stay in `queued` until concurrency allows them to run
- Added granular statuses (`processing`, `generating_file`) for better tracking

### Jobs Stuck in "queued"

**Possible Causes**:
1. Another job is currently processing (normal behavior with concurrency = 1)
2. Queue is not processing jobs (check logs for errors)
3. Worker thread crashed (check worker logs)

**Check**:
```bash
# Check queue stats
curl http://localhost:3000/api/v1/export-jobs/stats

# Check if any job is processing
SELECT * FROM export_jobs WHERE status = 'processing';
```

### Jobs Not Processing in Parallel

**Expected Behavior**: With `concurrency: 1`, jobs process sequentially, not in parallel.

**To Enable Parallel Processing**:
1. Increase concurrency in `export-queue.service.js`
2. Ensure server has enough memory
3. Monitor memory usage

## Admin Cache Seeding (Admin Request Cache)

### Overview

When materialized views are refreshed by the `refresh-materialized-views` cron, the system can **pre-generate admin exports** for selected reports and filters and store them in `cached_requests`.  
This ensures that when an **admin** calls `/api/v1/reports/execute`, responses are served from cache whenever possible (`executionType = 'CACHE'`), reducing load and latency.

### Flow

1. **Materialized view refresh**
   - Cron: `src/modules/materialized-view/crons/refresh-reports.cron.js`
   - Calls `refreshMaterializedViewsService()` to refresh views.
   - After success, calls `seedAdminRequestCacheForReports()` (admin cache seed).

2. **Admin cache seed service**
   - File: `src/services/admin-cache-seed.service.js`
   - Function: `seedAdminRequestCacheForReports()`
   - Steps:
     1. Load config from `site_settings` (see below).
     2. Determine report keys:
        - If `admin_cache_seed_reports_override` is a non-empty JSON array → use those `report_key`s.
        - Else: use all active reports from `report_master` (`is_active = true`).
     3. Determine filter options:
        - If `admin_cache_seed_filters_override` exists and is a valid JSON array → use it.
        - Else: fallback to global `available_filters` from `site_settings`.
        - Expects objects with `filter_option_key` (e.g., `current_month`, `last_month`, etc.).
     4. For each `(report_key, filter_option_key)` pair:
        - Calls `executeReportWithQueue({ email: adminEmail, filters: { month: filter_option_key }, reportKey })`.
        - Existing export + caching pipeline:
          - Resolves admin role/hierarchy.
          - Uses `handleRequestCachingOnEnqueue` with `is_admin = true`.
          - Inserts/updates `cached_requests` with `is_admin = true`, `sharepoint_url`, and `filename` on completion.
     5. Logs per-combination success/failure; failures do not break the whole seed.

3. **Admin execute behavior**
   - When an admin calls `/api/v1/reports/execute` with a `{ report_key, filters: { month: X } }` combination that was seeded:
     - `handleRequestCachingOnEnqueue` finds a matching row in `cached_requests` with:
       - `report_key`
       - `filters`
       - `is_admin = true`
     - It returns a completed response from cache:
       - `status: 'completed'`
       - `executionType: 'CACHE'`
       - `fileName`, `sharepointUrl`, `job_id` (via `createCachedExportJob`)
     - No new export job is enqueued.

### Configuration in `site_settings`

The admin cache seed feature is controlled entirely via `site_settings`:

- **`admin_cache_seed_enabled`** (TEXT)
  - `'1'` → admin cache seed runs after MV refresh.
  - Any other value or missing → seed is skipped.

- **`admin_cache_admin_email`** (TEXT)
  - Email used as the admin identity for seeding.
  - Must correspond to a valid admin user (so role/hierarchy resolution works).

- **`admin_cache_seed_filters_override`** (TEXT, JSON)
  - Optional JSON array of filter objects.
  - If present and valid, used instead of global `available_filters`.
  - Example value:
    ```json
    [
      { "filter_option_key": "current_month", "filter_option_title": "Current Month" },
      { "filter_option_key": "last_month", "filter_option_title": "Last Month" }
    ]
    ```

- **`admin_cache_seed_reports_override`** (TEXT, JSON)
  - Optional JSON array of report keys.
  - If present and non-empty, only these reports are seeded.
  - Example:
    ```json
    ["astra_report", "sample-and-promo-report"]
    ```

- **`available_filters`** (TEXT, JSON)
  - Global month filter options already used by `/api/v1/reports`.
  - Used as fallback for admin cache seeding when `admin_cache_seed_filters_override` is not set or invalid.

### Data Isolation (Admin vs Non-Admin)

- `cached_requests` now includes an `is_admin` boolean column.
- Non-admin cache entries:
  - `is_admin = false`
  - Cache key uses `user_email + report_key + filters + is_admin=false`.
- Admin cache entries (created by seed or runtime admin requests):
  - `is_admin = true`
  - Cache key uses `report_key + filters + is_admin=true` (ignores `user_email`).
- This prevents:
  - An admin request from ever reusing a non-admin cached export.
  - A non-admin request from seeing admin-seeded responses.

---

**Last Updated**: January 27, 2026







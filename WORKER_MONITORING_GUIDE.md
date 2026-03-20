# Worker Pool Monitoring Guide

## How to Check Worker Status

### 1. API Endpoint (Recommended)

**Endpoint**: `GET /api/v1/export-jobs/stats`

**Example**:
```bash
curl http://localhost:3027/api/v1/export-jobs/stats
```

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
      "workers": [
        {
          "workerId": 1,
          "type": "admin-reserved",
          "isBusy": true,
          "currentJobId": "job-123"
        },
        {
          "workerId": 2,
          "type": "admin-reserved",
          "isBusy": false,
          "currentJobId": null
        },
        {
          "workerId": 3,
          "type": "general",
          "isBusy": true,
          "currentJobId": "job-456"
        },
        {
          "workerId": 4,
          "type": "general",
          "isBusy": true,
          "currentJobId": "job-789"
        },
        {
          "workerId": 5,
          "type": "general",
          "isBusy": false,
          "currentJobId": null
        }
      ]
    },
    "memory": { ... },
    "timestamp": "..."
  }
}
```

### 2. Logs

Check application logs for detailed worker activity:

**Key Log Messages**:
- `"Assigning job to worker"` - Shows when a job is assigned to a worker
- `"Dispatcher assigned jobs in parallel"` - Shows how many jobs were assigned
- `"Worker freed - ready for next job"` - Shows when a worker completes a job

**Example log entries**:
```
[info] Assigning job to worker {
  jobId: "abc-123",
  workerId: 1,
  workerType: "admin-reserved",
  isAdminJob: true,
  workerStatus: {
    adminWorkersBusy: 1,
    adminWorkersIdle: 1,
    generalWorkersBusy: 0,
    generalWorkersIdle: 3
  }
}

[info] Dispatcher assigned jobs in parallel {
  assignmentCount: 3,
  workerStatus: {
    adminWorkers: { total: 2, busy: 2, idle: 0 },
    generalWorkers: { total: 3, busy: 1, idle: 2 }
  }
}
```

## Priority Rules Explained

### ✅ Rule 1: Admin Jobs → Admin Workers ONLY
- Admin jobs **ONLY** use admin workers (workers 1-2)
- If all admin workers are busy, admin jobs **WAIT** in queue
- **General workers NEVER process admin jobs** (even if idle)

### ✅ Rule 2: General Jobs → General Workers
- General jobs use general workers (workers 3-5)
- Only processes if **no admin jobs are waiting** (prevents starvation)

### ✅ Rule 3: General Jobs → Admin Workers (When Idle)
- Admin workers **CAN** help with general jobs
- **Only when**:
  - Admin workers are idle
  - No admin jobs are waiting in queue
- This improves overall throughput

## Example Scenarios

### Scenario 1: 5 Admin Jobs, 0 General Jobs
- **Workers 1-2**: Process 2 admin jobs (busy)
- **Workers 3-5**: Idle (cannot help with admin jobs)
- **Result**: 2 jobs running, 3 waiting in admin queue

### Scenario 2: 0 Admin Jobs, 5 General Jobs
- **Workers 3-5**: Process 3 general jobs (busy)
- **Workers 1-2**: Process 2 general jobs (helping, since no admin jobs waiting)
- **Result**: All 5 jobs running in parallel

### Scenario 3: 2 Admin Jobs, 3 General Jobs
- **Workers 1-2**: Process 2 admin jobs (busy)
- **Workers 3-5**: Process 3 general jobs (busy)
- **Result**: All 5 jobs running in parallel

### Scenario 4: 5 Admin Jobs, 5 General Jobs
- **Workers 1-2**: Process 2 admin jobs (busy)
- **Workers 3-5**: Process 3 general jobs (busy)
- **Admin Queue**: 3 admin jobs waiting
- **General Queue**: 2 general jobs waiting
- **Result**: 5 jobs running, 5 waiting

## Monitoring Tips

1. **Check `/stats` endpoint regularly** to see worker utilization
2. **Watch logs** for "Dispatcher assigned jobs" messages
3. **Monitor `activeJobs`** - should match sum of busy workers
4. **Check queue sizes** - if growing, workers might be overloaded

## Troubleshooting

**Issue**: Only 2 workers working
- **Check**: Are all jobs admin jobs? (Admin jobs can only use 2 workers)
- **Check**: Are general workers idle? (They can't help with admin jobs)

**Issue**: Workers not processing jobs
- **Check**: Queue sizes in `/stats` endpoint
- **Check**: Worker status (busy/idle counts)
- **Check**: Logs for "Dispatcher assigned jobs" messages

**Issue**: Jobs stuck in queue
- **Check**: All workers busy?
- **Check**: Are admin jobs waiting while general workers idle? (This is expected - general workers can't help)




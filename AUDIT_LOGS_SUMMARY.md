# Audit Logs Summary

## Currently Implemented Audit Logs

| Event Name | Action Value | Description | Category | Severity | Typical Outcome | When Logged |
|------------|--------------|-------------|----------|----------|-----------------|-------------|
| Bot conversation initiated | INITIATE_BOT | Bot initiated conversation for [Email] | Authentication | INFO | SUCCESS | User starts chat / Request arrives at reports endpoint |
| User validation success | USER_VALIDATED | User [Email] Validated with Role [Role] | Authentication | INFO | SUCCESS | Email found in system (Admin or normal user) |
| Unauthorized access | UNAUTHORIZED_ACCESS | Unauthorized access by [Email] | Authentication | CRITICAL | VIOLATION | User not in any group / Role cannot be resolved |
| API error | API_FAILURE | API Error: [Error Message] | Authentication | WARNING | FAILURE | Any unexpected error occurs |
| Reports fetched successfully | REPORTS_FETCHED | Reports fetched successfully for [Email] with Role [Role] | Data Access | INFO | SUCCESS | Reports successfully retrieved for user |
| No reports available | REPORTS_NOT_AVAILABLE | No reports available for [Email] with Role [Role] | Data Access | INFO | SUCCESS | No reports mapped to user's role |

## Implementation Details

### Location
- **Config File**: `src/config/audit-events.config.js`
- **Service**: `src/utils/audit.service.js`
- **Controller**: `src/modules/reports/controllers/read.controller.js`

### Usage Example
```javascript
import auditService from '../../../utils/audit.service.js';

// Log an event with custom description
await auditService.log('USER_VALIDATED', `User ${email} validated with role ${role}`);

// Or use default description from config
await auditService.log('USER_VALIDATED');
```

### Flow in Reports Endpoint

1. **INITIATE_BOT** → Logged immediately when request arrives
2. **USER_VALIDATED** → Logged when user role is successfully resolved (admin or normal user)
3. **UNAUTHORIZED_ACCESS** → Logged if user not found in hierarchy or role cannot be resolved
4. **REPORTS_FETCHED** → Logged when reports are successfully retrieved
5. **REPORTS_NOT_AVAILABLE** → Logged when no reports are available for user's role
6. **API_FAILURE** → Logged when any unexpected error occurs

## Adding New Audit Logs

To add a new audit log:

1. **Add event to config** (`src/config/audit-events.config.js`):
```javascript
NEW_EVENT: {
  event_name: 'New Event Name',
  action_value: 'NEW_EVENT',
  description_template: 'Default description',
  category: 'Category Name',
  severity: 'INFO', // or 'WARNING', 'CRITICAL'
  typical_outcome: 'SUCCESS', // or 'FAILURE', 'VIOLATION'
}
```

2. **Use in controller**:
```javascript
await auditService.log('NEW_EVENT', 'Custom description with details');
```



# Code Standards

This document outlines the coding standards and best practices for this project.

## Table of Contents

1. [General Principles](#general-principles)
2. [File Structure](#file-structure)
3. [Naming Conventions](#naming-conventions)
4. [Code Style](#code-style)
5. [Error Handling](#error-handling)
6. [Promises and Async/Await](#promises-and-asyncawait)
7. [Module Structure](#module-structure)
8. [Documentation](#documentation)
9. [Security](#security)

## General Principles

- **Consistency**: Follow existing patterns and conventions
- **Clarity**: Write code that is easy to read and understand
- **Maintainability**: Structure code for long-term maintenance
- **Security**: Always consider security implications
- **Performance**: Write efficient code, but prioritize clarity

## File Structure

### Module Organization

All features must be organized as modules in `src/modules/`:

```
src/modules/
├── module-name/
│   ├── controllers/
│   │   └── resource-name/
│   │       ├── create.controller.js
│   │       ├── read.controller.js
│   │       ├── update.controller.js
│   │       └── delete.controller.js
│   └── services/
│       └── resource-name.service.js
```

### File Naming

- **Controllers**: Use kebab-case with descriptive suffix
  - ✅ `create.controller.js`
  - ✅ `read.controller.js`
  - ❌ `createController.js`
  - ❌ `create.js`

- **Services**: Use kebab-case with `.service.js` suffix
  - ✅ `user.service.js`
  - ✅ `auth.service.js`
  - ❌ `userService.js`
  - ❌ `user.js`

- **Models**: Use PascalCase
  - ✅ `User.js`
  - ✅ `Project.js`
  - ❌ `user.js`
  - ❌ `userModel.js`

- **Routes**: Use kebab-case with `.routes.js` suffix
  - ✅ `auth.routes.js`
  - ✅ `project.routes.js`

- **Validators**: Use kebab-case with `.validator.js` suffix
  - ✅ `auth.validator.js`
  - ✅ `project.validator.js`

## Naming Conventions

### Variables and Functions

- Use **camelCase** for variables and functions
- Use descriptive names that indicate purpose
- Boolean variables should start with `is`, `has`, `can`, `should`

```javascript
// ✅ Good
const isActive = true;
const hasPermission = false;
const getUserById = async (id) => { ... };

// ❌ Bad
const active = true;
const perm = false;
const get = async (id) => { ... };
```

### Constants

- Use **UPPER_SNAKE_CASE** for constants
- Group related constants in objects

```javascript
// ✅ Good
const MAX_FILE_SIZE = 5242880;
const API_VERSION = 'v1';

// ✅ Good - Grouped
const CONFIG = {
  MAX_FILE_SIZE: 5242880,
  API_VERSION: 'v1',
};
```

### Classes and Models

- Use **PascalCase** for classes and models

```javascript
// ✅ Good
class UserService { ... }
const User = sequelize.define('User', ...);
```

## Code Style

### Indentation and Formatting

- Use **2 spaces** for indentation (no tabs)
- Use **single quotes** for strings
- Use **semicolons** at the end of statements
- Maximum line length: **100 characters**
- Trailing commas in multi-line objects/arrays

```javascript
// ✅ Good
const user = {
  id: '123',
  name: 'John Doe',
  email: 'john@example.com',
};

// ❌ Bad
const user = {id:"123",name:"John Doe",email:"john@example.com"}
```

### Imports

- Group imports in this order:
  1. External packages
  2. Internal modules (config, utils, models)
  3. Relative imports (services, controllers)

```javascript
// ✅ Good
import bcrypt from 'bcrypt';
import { User } from '../../../models/index.js';
import { NotFoundError } from '../../../utils/errors.js';
import * as userService from '../../services/user.service.js';
```

### Exports

- Use **named exports** for services and utilities
- Use **default exports** for models and main module files

```javascript
// ✅ Good - Named exports
export const getUserById = async (id) => { ... };
export const createUser = async (data) => { ... };

// ✅ Good - Default export
export default User;
```

## Error Handling

### Try-Catch Blocks

- **Always** use try-catch in async functions
- **Always** use try-catch in service methods
- Log errors with context (requestId, userId, etc.)

```javascript
// ✅ Good
export const getUserById = async (userId) => {
  try {
    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    return Promise.resolve(user);
  } catch (error) {
    logger.error('Get user by ID error:', error);
    return Promise.reject(error);
  }
};

// ❌ Bad
export const getUserById = async (userId) => {
  const user = await User.findByPk(userId);
  return user;
};
```

### Error Types

- Use custom error classes from `utils/errors.js`
- Provide meaningful error messages and codes

```javascript
// ✅ Good
throw new NotFoundError('User not found', 'USER_NOT_FOUND');
throw new BadRequestError('Invalid input', 'INVALID_INPUT');
throw new UnauthorizedError('Authentication required', 'AUTH_REQUIRED');

// ❌ Bad
throw new Error('Error');
throw 'Something went wrong';
```

## Promises and Async/Await

### Service Methods

- **MANDATORY**: All service methods must return promises
- Use `Promise.resolve()` for success
- Use `Promise.reject()` for errors
- Never return values directly from async functions in services

```javascript
// ✅ Good - Service method
export const getUserById = async (userId) => {
  try {
    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    return Promise.resolve(user);
  } catch (error) {
    logger.error('Get user by ID error:', error);
    return Promise.reject(error);
  }
};

// ❌ Bad - Direct return
export const getUserById = async (userId) => {
  const user = await User.findByPk(userId);
  return user; // Missing Promise.resolve()
};
```

### Controller Methods

- Controllers can use async/await without explicit Promise wrapping
- Always handle errors with `next(error)`

```javascript
// ✅ Good - Controller method
export const getUser = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.params.id);
    return successResponse(res, user, 200, req.requestId);
  } catch (error) {
    next(error);
  }
};
```

## Module Structure

### Controllers

- **Separate files** for each CRUD operation
- Controllers contain **business logic validation**
- Controllers call services, not models directly
- Always use standardized response helpers

```javascript
// ✅ Good - Separate controller files
// create.controller.js
export const createUser = async (req, res, next) => { ... };

// read.controller.js
export const getUserById = async (req, res, next) => { ... };
export const getUsers = async (req, res, next) => { ... };

// ❌ Bad - All in one file
export const createUser = async (req, res, next) => { ... };
export const getUserById = async (req, res, next) => { ... };
export const getUsers = async (req, res, next) => { ... };
```

### Services

- Services handle **data access only**
- All service methods **must return promises**
- Services should not contain business logic (that's in controllers)
- Services can call other services

```javascript
// ✅ Good - Service structure
export const getUserById = async (userId) => {
  try {
    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    return Promise.resolve(user);
  } catch (error) {
    logger.error('Get user by ID error:', error);
    return Promise.reject(error);
  }
};
```

## Documentation

### JSDoc Comments

- Add JSDoc comments to all exported functions
- Include parameter descriptions and return types
- Document complex logic

```javascript
/**
 * Get user by ID
 * @param {string} userId - User ID
 * @returns {Promise<Object>} User object
 */
export const getUserById = async (userId) => { ... };
```

### Inline Comments

- Use comments to explain **why**, not **what**
- Keep comments up-to-date with code changes
- Remove commented-out code before committing

```javascript
// ✅ Good - Explains why
// Token rotation: revoke old token before creating new one
await tokenRecord.update({ revoked: true });

// ❌ Bad - Explains what (obvious from code)
// Update the token record to set revoked to true
await tokenRecord.update({ revoked: true });
```

## Security

### Input Validation

- **Always** validate user input using Joi schemas
- Validate in middleware before controllers
- Sanitize data before database operations

```javascript
// ✅ Good
router.post('/', authenticate, validate(createUserSchema), createUser);

// ❌ Bad
router.post('/', authenticate, createUser);
```

### Authentication & Authorization

- Use `authenticate` middleware for protected routes
- Use `authorize` middleware for role-based access
- Never trust client input for authorization decisions

```javascript
// ✅ Good
router.delete('/:id', authenticate, authorize('admin'), deleteUser);

// ❌ Bad
router.delete('/:id', deleteUser);
```

### Sensitive Data

- Never log passwords, tokens, or sensitive information
- Use environment variables for secrets
- Hash passwords before storing

```javascript
// ✅ Good
logger.info('User logged in', { userId: user.id, email: user.email });

// ❌ Bad
logger.info('User logged in', { password: password, token: token });
```

## Code Quality Rules

### Duplicate Code

- **Avoid** code duplication
- Extract common logic into utility functions
- Use shared services for common operations

### Unhandled Promises

- **Never** leave promises unhandled
- Always use try-catch or `.catch()` for async operations
- Use `await` or handle promise chains properly

```javascript
// ✅ Good
try {
  await someAsyncOperation();
} catch (error) {
  logger.error('Error:', error);
}

// ❌ Bad
someAsyncOperation(); // Unhandled promise
```

### Structure Compliance

- Follow the module structure exactly
- Controllers and services must be in the same module folder
- Each CRUD operation must have a separate controller file
- Services must be in the `services/` folder

## Testing

- Write tests for all service methods
- Write integration tests for API endpoints
- Maintain test coverage above 80%
- Tests should be independent and isolated

## Git Commit Messages

- Use clear, descriptive commit messages
- Follow conventional commit format:
  - `feat:` for new features
  - `fix:` for bug fixes
  - `refactor:` for code refactoring
  - `docs:` for documentation
  - `test:` for tests
  - `chore:` for maintenance

Example:
```
feat: add user module with authentication
fix: resolve promise handling in project service
refactor: reorganize controllers into modules
```

## Validation

Before committing, ensure:
- ✅ All service methods return promises
- ✅ All async functions have try-catch
- ✅ No duplicate code
- ✅ Structure follows module pattern
- ✅ All imports are correct
- ✅ Code passes linting
- ✅ Tests pass

Run validation:
```bash
npm run validate
```

---

**Remember**: Code is read more often than it's written. Write for your future self and your teammates.


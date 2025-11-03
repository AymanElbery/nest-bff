import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * Roles Decorator
 * Used to specify required roles for route access
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
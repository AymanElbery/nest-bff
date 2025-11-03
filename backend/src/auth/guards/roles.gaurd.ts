import {
    Injectable,
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { UserSession } from '../interfaces/session.interface';

/**
 * Roles Guard
 * Validates user has required roles for route access
 */
@Injectable()
export class RolesGuard implements CanActivate {
    private readonly logger = new Logger(RolesGuard.name);

    constructor(private reflector: Reflector) { }

    canActivate(context: ExecutionContext): boolean {
        // Get required roles from route metadata
        const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);

        if (!requiredRoles || requiredRoles.length === 0) {
            // No roles required, allow access
            return true;
        }

        const request = context.switchToHttp().getRequest();
        const user = request.user as UserSession;

        if (!user || !user.roles) {
            this.logger.warn('User or roles not found in request');
            throw new ForbiddenException('Access denied');
        }

        // Check if user has any of the required roles
        const hasRole = requiredRoles.some((role) => user.roles.includes(role));

        if (!hasRole) {
            this.logger.warn(
                `User ${user.userId} missing required roles: ${requiredRoles.join(', ')}`,
            );
            throw new ForbiddenException('Insufficient permissions');
        }

        return true;
    }
}
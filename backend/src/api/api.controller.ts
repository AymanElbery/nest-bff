import { Controller, Get, UseGuards, Logger } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.gaurd';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserSession } from '../auth/interfaces/session.interface';

/**
 * API Controller
 * Example of protected API endpoints
 */
@Controller('api')
@UseGuards(AuthGuard, RolesGuard)
export class ApiController {
    private readonly logger = new Logger(ApiController.name);

    /**
     * Get current user profile
     * GET /api/me
     */
    @Get('me')
    async getProfile(@CurrentUser() user: UserSession | any) {
        this.logger.debug(`Profile requested for user: ${user.username}`);

        return {
            userId: user.userId,
            username: user.username,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            roles: user.roles,
            permissions: user.permissions,
        };
    }

    /**
     * Example admin-only endpoint
     * GET /api/admin/users
     */
    @Get('admin/users')
    @Roles('admin')
    async getUsers(@CurrentUser() user: UserSession | any) {
        this.logger.debug(`Admin endpoint accessed by: ${user.username}`);

        return {
            message: 'Admin access granted',
            users: [
                // Mock data - replace with actual data source
                { id: 1, username: 'user1', email: 'user1@example.com' },
                { id: 2, username: 'user2', email: 'user2@example.com' },
            ],
        };
    }

    /**
     * Example user-only endpoint
     * GET /api/user/dashboard
     */
    @Get('user/dashboard')
    @Roles('user', 'admin')
    async getDashboard(@CurrentUser() user: UserSession | any) {
        this.logger.debug(`Dashboard accessed by: ${user.username}`);

        return {
            message: `Welcome ${user.firstName} ${user.lastName}`,
            data: {
                // Mock dashboard data
                notifications: 5,
                tasks: 12,
            },
        };
    }

    /**
     * Health check endpoint (no authentication required)
     * GET /api/health
     */
    @Get('health')
    async health() {
        return {
            status: 'ok',
            timestamp: new Date().toISOString(),
        };
    }
}
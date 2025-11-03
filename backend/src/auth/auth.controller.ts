import {
    Controller,
    Get,
    Query,
    Res,
    UseGuards,
    UnauthorizedException,
    Logger,
    Req,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AuthGuard } from './guards/auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { ConfigService } from '@nestjs/config';

/**
 * Authentication Controller
 * Handles OAuth 2.1 + PKCE authentication endpoints
 */
@Controller('auth')
export class AuthController {
    private readonly logger = new Logger(AuthController.name);

    constructor(
        private authService: AuthService,
        private configService: ConfigService,
    ) { }

    /**
     * Initiate login flow
     * GET /auth/login
     */
    @Get('login')
    async login(@Res() res: Response) {
        try {
            const { redirectUrl } = await this.authService.initiateLogin();

            this.logger.log('Redirecting to Keycloak for authentication');
            return res.redirect(redirectUrl);
        } catch (error) {
            this.logger.error('Error initiating login', error);
            return res.redirect(
                `${this.configService.get('app.frontendUrl')}?error=login_failed`,
            );
        }
    }

    /**
     * OAuth callback endpoint
     * GET /auth/callback?code=xxx&state=yyy
     */
    @Get('callback')
    async callback(
        @Query('code') code: string,
        @Query('state') state: string,
        @Query('error') error: string,
        @Query('error_description') errorDescription: string,
        @Res() res: Response,
    ) {
        // Handle OAuth errors
        if (error) {
            this.logger.error(`OAuth error: ${error} - ${errorDescription}`);
            return res.redirect(
                `${this.configService.get('app.frontendUrl')}?error=${error}`,
            );
        }

        // Validate required parameters
        if (!code || !state) {
            this.logger.error('Missing code or state parameter');
            return res.redirect(
                `${this.configService.get('app.frontendUrl')}?error=invalid_callback`,
            );
        }

        try {
            const { redirectUrl } = await this.authService.handleCallback(code, state, res);

            this.logger.log('Authentication successful, redirecting to frontend');
            return res.redirect(redirectUrl);
        } catch (error) {
            this.logger.error('Error handling callback', error);
            return res.redirect(
                `${this.configService.get('app.frontendUrl')}?error=auth_failed`,
            );
        }
    }

    /**
     * Logout endpoint
     * GET /auth/logout
     */
    @Get('logout')
    @UseGuards(AuthGuard)
    async logout(
        @Req() req: Request,
        @Res() res: Response,
        @CurrentUser('sessionId') sessionId: string,
    ) {
        const frontendUrl = this.configService.get('app.frontendUrl') || '';
        const corsOrigin = this.configService.get('cors.origin');

        try {
            await this.authService.logout(sessionId, res);

            this.logger.log('Logout successful');
            
            // Set CORS headers before redirecting
            if (corsOrigin) {
                res.setHeader('Access-Control-Allow-Origin', corsOrigin);
                res.setHeader('Access-Control-Allow-Credentials', 'true');
            }
            this.logger.log(frontendUrl);
            return res.redirect(frontendUrl);
        } catch (error) {
            this.logger.error('Error during logout', error);
            
            // Set CORS headers before redirecting even on error
            if (corsOrigin) {
                res.setHeader('Access-Control-Allow-Origin', corsOrigin);
                res.setHeader('Access-Control-Allow-Credentials', 'true');
            }
            
            return res.redirect(frontendUrl);
        }
    }

    /**
     * Check authentication status
     * GET /auth/status
     */
    @Get('status')
    @UseGuards(AuthGuard)
    async status(@CurrentUser() user: any) {
        return {
            authenticated: true,
            user: {
                userId: user.userId,
                username: user.username,
                email: user.email,
                roles: user.roles,
            },
        };
    }
}
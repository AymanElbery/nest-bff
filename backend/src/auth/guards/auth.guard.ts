import {
    Injectable,
    CanActivate,
    ExecutionContext,
    UnauthorizedException,
    Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { RedisService } from '../../redis/redis.service';
import { KeycloakService } from '../../keycloak/keycloak.service';
import { ConfigService } from '@nestjs/config';
import { UserSession } from '../interfaces/session.interface';

/**
 * Authentication Guard
 * Validates session and automatically refreshes tokens if needed
 */
@Injectable()
export class AuthGuard implements CanActivate {
    private readonly logger = new Logger(AuthGuard.name);
    private readonly cookieName: string | any;

    constructor(
        private reflector: Reflector,
        private redisService: RedisService,
        private keycloakService: KeycloakService,
        private configService: ConfigService,
    ) {
        this.cookieName = this.configService.get('session.cookieName');
    }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<Request>();
        const response = context.switchToHttp().getResponse<Response>();

        // Extract session ID from cookie
        const sessionId = request.cookies?.[this.cookieName];

        if (!sessionId) {
            this.logger.warn('No session cookie found');
            throw new UnauthorizedException('Not authenticated');
        }

        // Retrieve session from Redis
        let session = await this.redisService.getUserSession(sessionId);

        if (!session) {
            this.logger.warn(`Session not found in Redis: ${sessionId}`);
            throw new UnauthorizedException('Session expired or invalid');
        }

        // Check if access token is expired or expiring soon
        if (this.keycloakService.isTokenExpiringSoon(session.accessTokenExpiresAt)) {
            this.logger.debug(`Access token expiring soon for session: ${sessionId}`);

            try {
                // Refresh the access token
                const tokens = await this.keycloakService.refreshAccessToken(session.refreshToken);

                // Update session with new tokens
                const now = Date.now();
                session.accessToken = tokens.access_token;
                session.refreshToken = tokens.refresh_token;
                session.idToken = tokens.id_token;
                session.accessTokenExpiresAt = now + tokens.expires_in * 1000;
                session.refreshTokenExpiresAt = now + tokens.refresh_expires_in * 1000;

                await this.redisService.storeUserSession(sessionId, session);

                this.logger.debug(`Access token refreshed for session: ${sessionId}`);
            } catch (error) {
                this.logger.error('Failed to refresh access token', error);
                // Clean up invalid session
                await this.redisService.deleteUserSession(sessionId);
                throw new UnauthorizedException('Session expired, please login again');
            }
        }

        // Check if refresh token is expired
        if (Date.now() >= session.refreshTokenExpiresAt) {
            this.logger.warn(`Refresh token expired for session: ${sessionId}`);
            await this.redisService.deleteUserSession(sessionId);
            throw new UnauthorizedException('Session expired, please login again');
        }

        // Attach user session to request
        request['user'] = session;

        return true;
    }
}
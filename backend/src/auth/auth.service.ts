import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import { RedisService } from '../redis/redis.service';
import { KeycloakService } from '../keycloak/keycloak.service';
import { PKCEUtil } from '../common/utils/pkce.util';
import { UserSession, PKCESession } from './interfaces/session.interface';
import { Response } from 'express';

/**
 * Authentication Service
 * Orchestrates the OAuth 2.1 + PKCE flow
 */
@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private redisService: RedisService,
        private keycloakService: KeycloakService,
        private configService: ConfigService,
    ) { }

    /**
     * Initiate login flow - generate PKCE parameters and redirect to Keycloak
     */
    async initiateLogin(): Promise<{ redirectUrl: string }> {
        // Generate PKCE parameters
        const state = PKCEUtil.generateState();
        const codeVerifier = PKCEUtil.generateCodeVerifier();
        const codeChallenge = PKCEUtil.generateCodeChallenge(codeVerifier);

        const redirectUri = `${this.configService.get('app.backendUrl')}/auth/callback`;

        // Store PKCE session temporarily
        const pkceSession: PKCESession = {
            state,
            codeVerifier,
            codeChallenge,
            redirectUri,
            createdAt: Date.now(),
        };

        await this.redisService.storePKCESession(state, pkceSession);

        // Get Keycloak authorization URL
        const authUrl = this.keycloakService.getAuthorizationUrl(
            redirectUri,
            state,
            codeChallenge,
        );

        this.logger.log('Login initiated with PKCE');
        return { redirectUrl: authUrl };
    }

    /**
     * Handle OAuth callback - exchange code for tokens and create session
     */
    async handleCallback(
        code: string,
        state: string,
        res: Response,
    ): Promise<{ sessionId: string; redirectUrl: string }> {
        // Retrieve PKCE session
        const pkceSession = await this.redisService.getPKCESession(state);

        if (!pkceSession) {
            this.logger.error('Invalid or expired state parameter');
            throw new UnauthorizedException('Invalid authentication state');
        }

        // Validate state matches (CSRF protection)
        if (pkceSession.state !== state) {
            this.logger.error('State mismatch - possible CSRF attack');
            throw new UnauthorizedException('Invalid state parameter');
        }

        try {
            // Exchange authorization code for tokens
            const tokens = await this.keycloakService.exchangeCodeForTokens(
                code,
                pkceSession.redirectUri,
                pkceSession.codeVerifier,
            );

            // Get user information
            const userInfo = await this.keycloakService.getUserInfo(tokens.access_token);

            // Extract roles from access token
            const roles = this.keycloakService.extractRoles(tokens.access_token);

            // Create session
            const sessionId = uuidv4();
            const now = Date.now();

            const userSession: UserSession = {
                sessionId,
                userId: userInfo.sub,
                username: userInfo.preferred_username,
                email: userInfo.email,
                firstName: userInfo.given_name,
                lastName: userInfo.family_name,
                roles,
                accessToken: tokens.access_token,
                refreshToken: tokens.refresh_token,
                idToken: tokens.id_token,
                accessTokenExpiresAt: now + tokens.expires_in * 1000,
                refreshTokenExpiresAt: now + tokens.refresh_expires_in * 1000,
                createdAt: now,
                lastAccessedAt: now,
            };

            // Store session in Redis
            await this.redisService.storeUserSession(sessionId, userSession);

            // Set secure HTTP-only cookie
            this.setSessionCookie(res, sessionId);

            this.logger.log(`User logged in: ${userSession.username} (${userSession.userId})`);

            return {
                sessionId,
                redirectUrl: this.configService.get('app.frontendUrl') || '',
            };
        } catch (error) {
            this.logger.error('Error during callback handling', error);
            throw new UnauthorizedException('Authentication failed');
        }
    }

    /**
     * Logout user - revoke tokens and clear session
     */
    async logout(sessionId: string, res: Response): Promise<void> {
        try {
            // Get session to retrieve refresh token
            const session = await this.redisService.getUserSession(sessionId);

            if (session) {
                // Logout from Keycloak (best effort)
                await this.keycloakService.logout(session.refreshToken);

                // Delete session from Redis
                await this.redisService.deleteUserSession(sessionId);

                this.logger.log(`User logged out: ${session.username}`);
            }

            // Clear cookie
            this.clearSessionCookie(res);
        } catch (error) {
            this.logger.error('Error during logout', error);
            // Still clear the cookie even if there's an error
            this.clearSessionCookie(res);
        }
    }

    /**
     * Get user profile from session
     */
    async getUserProfile(sessionId: string): Promise<any> {
        const session = await this.redisService.getUserSession(sessionId);

        if (!session) {
            throw new UnauthorizedException('Session not found');
        }

        return {
            userId: session.userId,
            username: session.username,
            email: session.email,
            firstName: session.firstName,
            lastName: session.lastName,
            roles: session.roles,
            permissions: session.permissions,
        };
    }

    /**
     * Set secure session cookie
     */
    private setSessionCookie(res: Response, sessionId: string): void {
        const cookieName = this.configService.get('session.cookieName');
        const cookieDomain = this.configService.get('session.cookieDomain');
        const isProduction = this.configService.get('nodeEnv') === 'production';

        res.cookie(cookieName, sessionId, {
            httpOnly: true, // Prevent XSS
            secure: isProduction, // HTTPS only in production
            sameSite: 'strict', // CSRF protection
            maxAge: this.configService.get('session.ttl') * 1000,
            domain: cookieDomain !== 'localhost' ? cookieDomain : undefined,
            path: '/',
        });

        this.logger.debug(`Session cookie set: ${sessionId}`);
    }

    /**
     * Clear session cookie
     */
    private clearSessionCookie(res: Response): void {
        const cookieName = this.configService.get('session.cookieName');
        const cookieDomain = this.configService.get('session.cookieDomain');

        res.clearCookie(cookieName, {
            httpOnly: true,
            secure: this.configService.get('nodeEnv') === 'production',
            sameSite: 'strict',
            domain: cookieDomain !== 'localhost' ? cookieDomain : undefined,
            path: '/',
        });

        this.logger.debug('Session cookie cleared');
    }
}
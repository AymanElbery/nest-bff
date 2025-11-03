import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';

/**
 * Keycloak Service
 * Handles all interactions with Keycloak server
 * Implements OAuth 2.1 with PKCE
 */
@Injectable()
export class KeycloakService {
    private readonly logger = new Logger(KeycloakService.name);
    private readonly keycloakConfig: any;
    private readonly tokenEndpoint: string;
    private readonly userInfoEndpoint: string;
    private readonly logoutEndpoint: string;
    private readonly authEndpoint: string;

    constructor(
        private configService: ConfigService,
        private httpService: HttpService,
    ) {
        this.keycloakConfig = this.configService.get('keycloak');
        const baseUrl = `${this.keycloakConfig.serverUrl}/realms/${this.keycloakConfig.realm}/protocol/openid-connect`;

        this.tokenEndpoint = `${baseUrl}/token`;
        this.userInfoEndpoint = `${baseUrl}/userinfo`;
        this.logoutEndpoint = `${baseUrl}/logout`;
        this.authEndpoint = `${baseUrl}/auth`;
    }

    /**
     * Get authorization URL for OAuth flow
     */
    getAuthorizationUrl(
        redirectUri: string,
        state: string,
        codeChallenge: string,
    ): string {
        const params = new URLSearchParams({
            client_id: this.keycloakConfig.clientId,
            response_type: 'code',
            scope: 'openid profile email',
            redirect_uri: redirectUri,
            state: state,
            code_challenge: codeChallenge,
            code_challenge_method: 'S256',
        });

        return `${this.authEndpoint}?${params.toString()}`;
    }

    /**
     * Exchange authorization code for tokens using PKCE
     */
    async exchangeCodeForTokens(
        code: string,
        redirectUri: string,
        codeVerifier: string,
    ): Promise<{
        access_token: string;
        refresh_token: string;
        id_token: string;
        expires_in: number;
        refresh_expires_in: number;
    }> {
        try {
            const params = new URLSearchParams({
                grant_type: 'authorization_code',
                client_id: this.keycloakConfig.clientId,
                code: code,
                redirect_uri: redirectUri,
                code_verifier: codeVerifier,
            });

            // Add client secret if configured (confidential client)
            if (this.keycloakConfig.clientSecret) {
                params.append('client_secret', this.keycloakConfig.clientSecret);
            }

            const response = await firstValueFrom(
                this.httpService.post(this.tokenEndpoint, params.toString(), {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                }),
            );

            this.logger.debug('Successfully exchanged code for tokens');
            return response.data;
        } catch (error) {
            this.handleKeycloakError(error, 'Error exchanging code for tokens');
            throw new UnauthorizedException('Failed to exchange authorization code');
        }
    }

    /**
     * Refresh access token using refresh token
     */
    async refreshAccessToken(refreshToken: string): Promise<{
        access_token: string;
        refresh_token: string;
        id_token: string;
        expires_in: number;
        refresh_expires_in: number;
    }> {
        try {
            const params = new URLSearchParams({
                grant_type: 'refresh_token',
                client_id: this.keycloakConfig.clientId,
                refresh_token: refreshToken,
            });

            // Add client secret if configured
            if (this.keycloakConfig.clientSecret) {
                params.append('client_secret', this.keycloakConfig.clientSecret);
            }

            const response = await firstValueFrom(
                this.httpService.post(this.tokenEndpoint, params.toString(), {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                }),
            );

            this.logger.debug('Successfully refreshed access token');
            return response.data;
        } catch (error) {
            this.handleKeycloakError(error, 'Error refreshing access token');
            throw new UnauthorizedException('Failed to refresh access token');
        }
    }

    /**
     * Get user information from Keycloak
     */
    async getUserInfo(accessToken: string): Promise<any> {
        try {
            const response = await firstValueFrom(
                this.httpService.get(this.userInfoEndpoint, {
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                }),
            );

            this.logger.debug(`Retrieved user info for: ${response.data.preferred_username}`);
            return response.data;
        } catch (error) {
            this.handleKeycloakError(error, 'Error retrieving user info');
            throw new UnauthorizedException('Failed to retrieve user information');
        }
    }

    /**
     * Logout user from Keycloak
     */
    async logout(refreshToken: string): Promise<void> {
        try {
            const params = new URLSearchParams({
                client_id: this.keycloakConfig.clientId,
                refresh_token: refreshToken,
            });

            // Add client secret if configured
            if (this.keycloakConfig.clientSecret) {
                params.append('client_secret', this.keycloakConfig.clientSecret);
            }

            await firstValueFrom(
                this.httpService.post(this.logoutEndpoint, params.toString(), {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                }),
            );

            this.logger.debug('Successfully logged out from Keycloak');
        } catch (error) {
            // Log but don't throw - logout should succeed even if Keycloak call fails
            this.logger.warn('Error during Keycloak logout', error);
        }
    }

    /**
     * Decode JWT token (without verification - for internal use only)
     * Token validation is done by Keycloak
     */
    decodeToken(token: string): any {
        try {
            const base64Payload = token.split('.')[1];
            const payload = Buffer.from(base64Payload, 'base64').toString();
            return JSON.parse(payload);
        } catch (error) {
            this.logger.error('Error decoding token', error);
            return null;
        }
    }

    /**
     * Extract roles from token
     */
    extractRoles(token: string): string[] {
        const decoded = this.decodeToken(token);
        if (!decoded) return [];

        const roles: string[] = [];

        // Realm roles
        if (decoded.realm_access?.roles) {
            roles.push(...decoded.realm_access.roles);
        }

        // Client roles
        if (decoded.resource_access?.[this.keycloakConfig.clientId]?.roles) {
            roles.push(...decoded.resource_access[this.keycloakConfig.clientId].roles);
        }

        return roles;
    }

    /**
     * Check if token is expired or about to expire (within 30 seconds)
     */
    isTokenExpiringSoon(expiresAt: number): boolean {
        const now = Date.now();
        const timeUntilExpiry = expiresAt - now;
        return timeUntilExpiry < 30000; // 30 seconds buffer
    }

    /**
     * Handle Keycloak errors consistently
     */
    private handleKeycloakError(error: any, message: string): void {
        if (error instanceof AxiosError) {
            this.logger.error(
                `${message}: ${error.response?.status} - ${JSON.stringify(error.response?.data)}`,
            );
        } else {
            this.logger.error(message, error);
        }
    }
}
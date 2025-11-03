import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { UserSession, PKCESession } from '../auth/interfaces/session.interface';

/**
 * Redis Service for session and token management
 * Handles all Redis operations with proper error handling and connection management
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
    private readonly logger = new Logger(RedisService.name);
    private client: RedisClientType;
    private isConnected = false;

    // Key prefixes for namespacing
    private readonly SESSION_PREFIX = 'session:';
    private readonly PKCE_PREFIX = 'pkce:';

    constructor(private configService: ConfigService) {
        this.initializeRedisClient();
    }

    /**
     * Initialize Redis client with reconnection strategy
     */
    private async initializeRedisClient() {
        const redisConfig = this.configService.get('redis');

        this.client = createClient({
            socket: {
                host: redisConfig.host,
                port: redisConfig.port,
                reconnectStrategy: (retries) => {
                    if (retries > 10) {
                        this.logger.error('Max Redis reconnection attempts reached');
                        return new Error('Max reconnection attempts reached');
                    }
                    const delay = Math.min(retries * 100, 3000);
                    this.logger.warn(`Reconnecting to Redis in ${delay}ms...`);
                    return delay;
                },
            },
            password: redisConfig.password || undefined,
            database: redisConfig.db,
        });

        this.client.on('error', (err) => {
            this.logger.error('Redis Client Error', err);
            this.isConnected = false;
        });

        this.client.on('connect', () => {
            this.logger.log('Redis Client Connected');
            this.isConnected = true;
        });

        this.client.on('ready', () => {
            this.logger.log('Redis Client Ready');
        });

        this.client.on('reconnecting', () => {
            this.logger.warn('Redis Client Reconnecting...');
        });

        try {
            await this.client.connect();
        } catch (error) {
            this.logger.error('Failed to connect to Redis', error);
            throw error;
        }
    }

    /**
     * Store PKCE session data temporarily (5 minutes TTL)
     */
    async storePKCESession(state: string, data: PKCESession): Promise<void> {
        try {
            const key = `${this.PKCE_PREFIX}${state}`;
            await this.client.setEx(
                key,
                300, // 5 minutes
                JSON.stringify(data),
            );
            this.logger.debug(`PKCE session stored: ${state}`);
        } catch (error) {
            this.logger.error('Error storing PKCE session', error);
            throw error;
        }
    }

    /**
     * Retrieve and delete PKCE session (one-time use)
     */
    async getPKCESession(state: string): Promise<PKCESession | null> {
        try {
            const key = `${this.PKCE_PREFIX}${state}`;
            const data = await this.client.get(key);

            if (!data) {
                this.logger.warn(`PKCE session not found: ${state}`);
                return null;
            }

            // Delete after retrieval (one-time use)
            await this.client.del(key);

            return JSON.parse(data) as PKCESession;
        } catch (error) {
            this.logger.error('Error retrieving PKCE session', error);
            throw error;
        }
    }

    /**
     * Store user session with tokens
     */
    async storeUserSession(sessionId: string, session: UserSession, ttl?: number): Promise<void> {
        try {
            const key = `${this.SESSION_PREFIX}${sessionId}`;
            const sessionTTL = ttl || this.configService.get('session.ttl');

            await this.client.setEx(
                key,
                sessionTTL || 0,
                JSON.stringify(session),
            );

            this.logger.debug(`User session stored: ${sessionId} for user: ${session.userId}`);
        } catch (error) {
            this.logger.error('Error storing user session', error);
            throw error;
        }
    }

    /**
     * Retrieve user session
     */
    async getUserSession(sessionId: string): Promise<UserSession | null> {
        try {
            const key = `${this.SESSION_PREFIX}${sessionId}`;
            const data = await this.client.get(key);

            if (!data) {
                this.logger.debug(`Session not found: ${sessionId}`);
                return null;
            }

            const session = JSON.parse(data) as UserSession;

            // Update last accessed time
            session.lastAccessedAt = Date.now();
            await this.storeUserSession(sessionId, session);

            return session;
        } catch (error) {
            this.logger.error('Error retrieving user session', error);
            throw error;
        }
    }

    /**
     * Update existing session (e.g., after token refresh)
     */
    async updateUserSession(sessionId: string, updates: Partial<UserSession>): Promise<void> {
        try {
            const session = await this.getUserSession(sessionId);
            if (!session) {
                throw new Error('Session not found');
            }

            const updatedSession = { ...session, ...updates };
            await this.storeUserSession(sessionId, updatedSession);

            this.logger.debug(`Session updated: ${sessionId}`);
        } catch (error) {
            this.logger.error('Error updating session', error);
            throw error;
        }
    }

    /**
     * Delete user session (logout)
     */
    async deleteUserSession(sessionId: string): Promise<void> {
        try {
            const key = `${this.SESSION_PREFIX}${sessionId}`;
            await this.client.del(key);
            this.logger.debug(`Session deleted: ${sessionId}`);
        } catch (error) {
            this.logger.error('Error deleting session', error);
            throw error;
        }
    }

    /**
     * Check if session exists
     */
    async sessionExists(sessionId: string): Promise<boolean> {
        try {
            const key = `${this.SESSION_PREFIX}${sessionId}`;
            const exists = await this.client.exists(key);
            return exists === 1;
        } catch (error) {
            this.logger.error('Error checking session existence', error);
            return false;
        }
    }

    /**
     * Get session TTL (time to live in seconds)
     */
    async getSessionTTL(sessionId: string): Promise<number> {
        try {
            const key = `${this.SESSION_PREFIX}${sessionId}`;
            return await this.client.ttl(key);
        } catch (error) {
            this.logger.error('Error getting session TTL', error);
            return -1;
        }
    }

    /**
     * Extend session TTL
     */
    async extendSession(sessionId: string, ttl?: number): Promise<void> {
        try {
            const key = `${this.SESSION_PREFIX}${sessionId}`;
            const sessionTTL = ttl || this.configService.get('session.ttl');
            await this.client.expire(key, sessionTTL || 0);
            this.logger.debug(`Session extended: ${sessionId}`);
        } catch (error) {
            this.logger.error('Error extending session', error);
            throw error;
        }
    }

    /**
     * Cleanup on module destroy
     */
    async onModuleDestroy() {
        if (this.isConnected) {
            await this.client.quit();
            this.logger.log('Redis connection closed');
        }
    }
}
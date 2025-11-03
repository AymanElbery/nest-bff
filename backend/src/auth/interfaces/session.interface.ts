export interface UserSession {
    sessionId: string;
    userId: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
    roles: string[];
    permissions?: string[];
    accessToken: string;
    refreshToken: string;
    idToken?: string;
    accessTokenExpiresAt: number;
    refreshTokenExpiresAt: number;
    createdAt: number;
    lastAccessedAt: number;
}

export interface PKCESession {
    state: string;
    codeVerifier: string;
    codeChallenge: string;
    redirectUri: string;
    createdAt: number;
}
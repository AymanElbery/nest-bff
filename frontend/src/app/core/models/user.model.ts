export interface User {
    userId: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
    roles: string[];
    permissions?: string[];
}

export interface AuthStatus {
    authenticated: boolean;
    user?: User;
}
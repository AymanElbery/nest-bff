import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { catchError, tap, map } from 'rxjs/operators';
import { User, AuthStatus } from '../models/user.model';
import { environment } from '../../../environments/environment';

/**
 * Authentication Service
 * Manages user authentication state and communicates with BFF
 */
@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private readonly apiUrl = environment.apiUrl;

    // Authentication state
    private currentUserSubject = new BehaviorSubject<User | null>(null);
    public currentUser$ = this.currentUserSubject.asObservable();

    private isAuthenticatedSubject = new BehaviorSubject<boolean>(false);
    public isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

    constructor(
        private http: HttpClient,
        private router: Router
    ) {
        // Check authentication status on service initialization
        this.checkAuthStatus();
    }

    /**
     * Check if user is authenticated
     */
    private checkAuthStatus(): void {
        this.http.get<AuthStatus>(`${this.apiUrl}/auth/status`, {
            withCredentials: true
        }).pipe(
            tap(status => {
                if (status.authenticated && status.user) {
                    this.setAuthState(status.user);
                }
            }),
            catchError(() => {
                // Not authenticated - this is expected
                this.clearAuthState();
                return throwError(() => new Error('Not authenticated'));
            })
        ).subscribe();
    }

    /**
     * Initiate login (redirects to BFF which redirects to Keycloak)
     */
    login(): void {
        window.location.href = `${this.apiUrl}/auth/login`;
    }

    /**
     * Logout user
     */
    logout(): Observable<void> {
        return this.http.get<void>(`${this.apiUrl}/auth/logout`, {
            withCredentials: true
        }).pipe(
            tap(() => {
                this.clearAuthState();
                this.router.navigate(['/']);
            }),
            catchError(this.handleError)
        );
    }

    /**
     * Get current user profile
     */
    getUserProfile(): Observable<User> {
        return this.http.get<User>(`${this.apiUrl}/api/me`, {
            withCredentials: true
        }).pipe(
            tap(user => this.setAuthState(user)),
            catchError(this.handleError)
        );
    }

    /**
     * Check if user has specific role
     */
    hasRole(role: string): boolean {
        const user = this.currentUserSubject.value;
        return user ? user.roles.includes(role) : false;
    }

    /**
     * Check if user has any of the specified roles
     */
    hasAnyRole(roles: string[]): boolean {
        const user = this.currentUserSubject.value;
        if (!user) return false;
        return roles.some(role => user.roles.includes(role));
    }

    /**
     * Get current user value (synchronous)
     */
    get currentUserValue(): User | null {
        return this.currentUserSubject.value;
    }

    /**
     * Check if authenticated (synchronous)
     */
    get isAuthenticated(): boolean {
        return this.isAuthenticatedSubject.value;
    }

    /**
     * Set authentication state
     */
    private setAuthState(user: User): void {
        this.currentUserSubject.next(user);
        this.isAuthenticatedSubject.next(true);
    }

    /**
     * Clear authentication state
     */
    private clearAuthState(): void {
        this.currentUserSubject.next(null);
        this.isAuthenticatedSubject.next(false);
    }

    /**
     * Handle HTTP errors
     */
    private handleError(error: HttpErrorResponse): Observable<never> {
        let errorMessage = 'An error occurred';

        if (error.error instanceof ErrorEvent) {
            // Client-side error
            errorMessage = `Error: ${error.error.message}`;
        } else {
            // Server-side error
            errorMessage = `Error Code: ${error.status}\nMessage: ${error.message}`;
        }

        console.error(errorMessage);
        return throwError(() => new Error(errorMessage));
    }
}
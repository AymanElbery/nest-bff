import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { map, take } from 'rxjs/operators';

/**
 * Authentication Route Guard
 * Protects routes that require authentication
 */
export const authGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return authService.isAuthenticated$.pipe(
        take(1),
        map(isAuthenticated => {
            if (isAuthenticated) {
                return true;
            }

            // Not authenticated - redirect to home
            console.warn('Access denied - user not authenticated');
            router.navigate(['/'], {
                queryParams: { returnUrl: state.url }
            });
            return false;
        })
    );
};

/**
 * Role-based Route Guard Factory
 * Protects routes based on required roles
 */
export const roleGuard = (requiredRoles: string[]): CanActivateFn => {
    return (route, state) => {
        const authService = inject(AuthService);
        const router = inject(Router);

        return authService.isAuthenticated$.pipe(
            take(1),
            map(isAuthenticated => {
                if (!isAuthenticated) {
                    router.navigate(['/']);
                    return false;
                }

                if (authService.hasAnyRole(requiredRoles)) {
                    return true;
                }

                // User doesn't have required role
                console.warn('Access denied - insufficient permissions');
                router.navigate(['/unauthorized']);
                return false;
            })
        );
    };
};
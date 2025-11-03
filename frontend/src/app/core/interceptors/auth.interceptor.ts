import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

/**
 * Authentication HTTP Interceptor
 * Handles 401 unauthorized responses and redirects to login
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const router = inject(Router);

    // Ensure credentials are included in all requests
    const authReq = req.clone({
        withCredentials: true
    });

    return next(authReq).pipe(
        catchError((error: HttpErrorResponse) => {
            if (error.status === 401) {
                // Unauthorized - redirect to home/login
                console.warn('Unauthorized access - redirecting to login');
                router.navigate(['/'], {
                    queryParams: { sessionExpired: 'true' }
                });
            }

            return throwError(() => error);
        })
    );
};
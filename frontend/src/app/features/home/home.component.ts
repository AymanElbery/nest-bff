import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { User } from '../../core/models/user.model';

@Component({
    selector: 'app-home',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './home.component.html',
    styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
    isAuthenticated$!: Observable<boolean>;
    currentUser$!: Observable<User | null>;
    sessionExpired = false;
    errorMessage = '';

    constructor(
        private authService: AuthService,
        private router: Router,
        private route: ActivatedRoute
    ) {
        this.isAuthenticated$ = this.authService.isAuthenticated$;
        this.currentUser$ = this.authService.currentUser$;
    }

    ngOnInit(): void {
        // Check for session expiration or errors
        this.route.queryParams.subscribe(params => {
            if (params['sessionExpired']) {
                this.sessionExpired = true;
            }
            if (params['error']) {
                this.errorMessage = this.getErrorMessage(params['error']);
            }
        });
    }

    login(): void {
        this.authService.login();
    }

    logout(): void {
        this.authService.logout().subscribe();
    }

    navigateToProfile(): void {
        this.router.navigate(['/profile']);
    }

    private getErrorMessage(error: string): string {
        const errorMessages: { [key: string]: string } = {
            'login_failed': 'Login failed. Please try again.',
            'auth_failed': 'Authentication failed. Please try again.',
            'invalid_callback': 'Invalid authentication callback.',
            'access_denied': 'Access denied by authorization server.'
        };

        return errorMessages[error] || 'An error occurred during authentication.';
    }
}
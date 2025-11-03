import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { User } from '../../core/models/user.model';

@Component({
    selector: 'app-profile',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './profile.component.html',
    styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
    user: User | null = null;
    loading = true;
    error = '';

    constructor(
        private authService: AuthService,
        private router: Router
    ) { }

    ngOnInit(): void {
        this.loadProfile();
    }

    loadProfile(): void {
        this.loading = true;
        this.authService.getUserProfile().subscribe({
            next: (user) => {
                this.user = user;
                this.loading = false;
            },
            error: (err) => {
                this.error = 'Failed to load profile';
                this.loading = false;
                console.error('Error loading profile:', err);
            }
        });
    }

    goBack(): void {
        this.router.navigate(['/']);
    }

    logout(): void {
        this.authService.logout().subscribe();
    }
}
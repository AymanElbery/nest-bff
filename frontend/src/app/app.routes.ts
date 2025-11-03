import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { ProfileComponent } from './features/profile/profile.component';
import { CallbackComponent } from './features/callback/callback.component';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
    {
        path: '',
        component: HomeComponent
    },
    {
        path: 'profile',
        component: ProfileComponent,
        canActivate: [authGuard]
    },
    {
        path: 'callback',
        component: CallbackComponent
    },
    {
        path: 'unauthorized',
        component: HomeComponent
    },
    {
        path: '**',
        redirectTo: ''
    }
];
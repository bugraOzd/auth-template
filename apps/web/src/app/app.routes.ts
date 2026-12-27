import type { Routes } from '@angular/router';
import { authGuard, guestGuard, requirePermission } from './session/guards';
import { Empty, Forbidden, NotFound } from './ui/message-pages';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Home',
    canActivate: [authGuard],
    loadComponent: () => import('./home/home').then((m) => m.Home),
  },
  {
    path: 'login',
    title: 'Log in',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/login').then((m) => m.Login),
  },
  {
    path: 'register',
    title: 'Create an account',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/register').then((m) => m.Register),
  },
  // The pages for mail links are open to everyone: another account may be logged in here.
  {
    path: 'verify-email',
    title: 'Verify your email address',
    loadComponent: () => import('./auth/verify-email').then((m) => m.VerifyEmail),
  },
  {
    path: 'forgot-password',
    title: 'Forgot your password?',
    loadComponent: () => import('./auth/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'reset-password',
    title: 'Set a new password',
    loadComponent: () => import('./auth/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: 'profile',
    title: 'Your profile',
    canActivate: [authGuard],
    loadComponent: () => import('./profile/profile').then((m) => m.Profile),
  },
  {
    path: 'admin/users',
    title: 'Users',
    canActivate: [requirePermission('users:read')],
    loadComponent: () => import('./admin/users').then((m) => m.Users),
  },
  {
    path: 'admin/roles',
    title: 'Roles',
    canActivate: [requirePermission('roles:manage')],
    loadComponent: () => import('./admin/roles').then((m) => m.Roles),
  },
  {
    path: 'admin/audit',
    title: 'Audit log',
    canActivate: [requirePermission('audit:read')],
    loadComponent: () => import('./admin/audit').then((m) => m.Audit),
  },
  { path: 'forbidden', title: 'No access', component: Forbidden },
  // In place of a page while it is not known who is logged in, see session/tab-sync.ts.
  { path: 'checking', component: Empty },
  { path: '**', title: 'Page not found', component: NotFound },
];

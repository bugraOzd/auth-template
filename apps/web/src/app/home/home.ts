import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../session/session';

/** The first page after the login. Replace it with your application. */
@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <h1>Welcome, {{ user()?.displayName }}</h1>
    <p>You are logged in as {{ user()?.email }}. Your application starts here.</p>
    <p><a routerLink="/profile">Go to your profile</a></p>
  `,
})
export class Home {
  protected readonly user = inject(Session).user;
}

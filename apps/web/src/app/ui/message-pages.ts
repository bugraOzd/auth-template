import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <h1>Page not found</h1>
    <p><a routerLink="/">Go to the start page</a></p>
  `,
})
export class NotFound {}

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  template: `
    <h1>No access</h1>
    <p>Your account does not have the permission for this page.</p>
    <p><a routerLink="/">Go to the start page</a></p>
  `,
})
export class Forbidden {}

@Component({ selector: 'app-empty', template: '' })
export class Empty {}

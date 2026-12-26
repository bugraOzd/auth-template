# Comparison

How AuthTemplate differs from six other ways to add login to an application, and when one of them is the better choice.

Checked on 26 December 2026 by reading the official documentation listed under [Sources](#sources). None of the other products was installed or tested for this. "Not found" means that the pages listed there do not mention it, not that it does not exist. Products change, so check their documentation before you decide. Corrections are welcome.

## The main difference

AuthTemplate is code that you copy and then own. The others are libraries, servers or services that someone else keeps developing.

- **What you gain:** a complete API and web app that you can read and change, with accounts in your own database and no other service to run or pay for.
- **What you give up:** a fix in the template does not reach your project by itself. You have to notice it and apply it. A library gets fixes with an update, and a hosted service without any work of yours.

AuthTemplate is also new. Nobody independent has reviewed it, and it has not been tried on a public server or with real Google and GitHub keys.

## Overview

|                         | AuthTemplate                               | Auth.js                                        | Better Auth                           | Keycloak                                       | Supabase Auth                                            | Clerk                                       | ASP.NET Core Identity                           |
| ----------------------- | ------------------------------------------ | ---------------------------------------------- | ------------------------------------- | ---------------------------------------------- | -------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------- |
| What it is              | Template: NestJS API, Angular or React app | TypeScript library                             | TypeScript library                    | Server that you run                            | Server, hosted or run by you                             | Hosted service                              | Part of ASP.NET Core                            |
| Where accounts are      | Your PostgreSQL                            | Your database, or none                         | Your database                         | The database of Keycloak                       | The PostgreSQL database of the Supabase project          | At Clerk                                    | Your database                                   |
| Email and password      | Yes                                        | You write the check, the hashing and the reset | Yes, you send the mails               | Yes                                            | Yes                                                      | Yes                                         | Yes, you send the mails                         |
| Second factor (TOTP)    | No                                         | Not found                                      | Yes, plugin                           | Yes                                            | Yes                                                      | Yes, paid plan                              | Yes                                             |
| Passkeys                | No                                         | Experimental                                   | Yes, plugin                           | Yes                                            | Experimental                                             | Yes, paid plan                              | Yes, from .NET 10                               |
| SAML login              | No                                         | Not found                                      | Yes, plugin                           | Yes, also LDAP                                 | Yes, paid plan when hosted                               | Yes, paid plan                              | Not found                                       |
| Organizations           | No                                         | Not found                                      | Yes, plugin                           | Yes                                            | Not found                                                | Yes                                         | Not found                                       |
| Roles and permissions   | Yes, checked in the API                    | You build them                                 | Yes, plugins                          | Yes                                            | You build them with a token claim and row level security | Yes, within organizations                   | Roles, claims and policies                      |
| Ready-made pages        | Login, profile, users, roles, audit        | Login                                          | Not found                             | Login, account, admin                          | Login blocks for React, Vue and others, not for Angular  | Components for sign-in, sign-up and profile | Login and account, for Razor Pages and Blazor   |
| With NestJS and Angular | Built for both                             | Not found                                      | NestJS: community. Angular: not found | Any stack that supports OpenID Connect or SAML | JavaScript client, with an official Angular tutorial     | Angular: community. NestJS: not found       | Angular works with its API. The backend is .NET |
| License                 | MIT                                        | ISC                                            | MIT                                   | Apache 2.0                                     | MIT (auth server)                                        | Commercial service with a free plan         | MIT                                             |

"Paid plan" is about production use.

## When to choose which

**Auth.js:** you have an existing project that uses it, or you want sessions without any database. The project is now part of Better Auth, and its README recommends Better Auth for new projects unless it lacks something you need.

**Better Auth:** you use TypeScript, want a library that you can update, and need MFA, passkeys, SAML or organizations. For most new TypeScript projects without pages to start from, it is probably a better choice than AuthTemplate. You build the pages yourself.

**Keycloak:** several applications share one login, or you need SAML, LDAP or Active Directory. You run and update another server with its own database.

**Supabase Auth:** you want the database, storage and login from one place, and are fine with checking access through row level security in PostgreSQL. In a browser app without server-side rendering, the client keeps the session in local storage by default, where scripts on the page can read it. AuthTemplate uses httpOnly cookies instead.

**Clerk:** you want to run as little as possible yourself and use one of its supported frameworks, or need organizations quickly. The accounts are with a provider that charges by usage, and MFA, passkeys and SAML need a paid plan in production.

**ASP.NET Core Identity:** your backend is .NET. It is the built-in answer there. It is not an OpenID Connect server for other applications.

**AuthTemplate:** you start a new application with NestJS and Angular or React, want working pages and an API from the first day, and want to own and understand the code. Email and password, Google, GitHub and roles are enough for you, and you accept maintaining it.

Do not choose AuthTemplate if you need MFA, passkeys, SAML or organizations now, if one login has to serve several applications, or if nobody on your team can maintain login code.

## Sources

- **AuthTemplate:** this repository. [SECURITY.md](SECURITY.md) lists what is tested and what is missing.
- **Auth.js:** [introduction](https://authjs.dev/getting-started), [credentials](https://authjs.dev/getting-started/authentication/credentials), [passkeys](https://authjs.dev/getting-started/providers/passkey), [roles](https://authjs.dev/guides/role-based-access-control), [pages](https://authjs.dev/getting-started/session-management/custom-pages), [repository](https://github.com/nextauthjs/next-auth)
- **Better Auth:** [introduction](https://www.better-auth.com/docs/introduction), [email and password](https://www.better-auth.com/docs/authentication/email-password), [2FA](https://www.better-auth.com/docs/plugins/2fa), [passkeys](https://www.better-auth.com/docs/plugins/passkey), [SSO](https://www.better-auth.com/docs/plugins/sso), [organizations](https://www.better-auth.com/docs/plugins/organization), [admin](https://www.better-auth.com/docs/plugins/admin), [client](https://www.better-auth.com/docs/concepts/client), [NestJS](https://www.better-auth.com/docs/integrations/nestjs), [repository](https://github.com/better-auth/better-auth)
- **Keycloak:** [overview](https://www.keycloak.org/), [administration guide](https://www.keycloak.org/docs/latest/server_admin/index.html), [database](https://www.keycloak.org/server/db), [securing applications](https://www.keycloak.org/securing-apps/overview), [getting started](https://www.keycloak.org/getting-started/getting-started-docker), [repository](https://github.com/keycloak/keycloak)
- **Supabase Auth:** [overview](https://supabase.com/docs/guides/auth), [passwords](https://supabase.com/docs/guides/auth/passwords), [MFA](https://supabase.com/docs/guides/auth/auth-mfa), [passkeys](https://supabase.com/docs/guides/auth/passkeys), [SAML](https://supabase.com/docs/guides/auth/enterprise-sso/auth-sso-saml), [roles](https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac), [session storage](https://supabase.com/docs/guides/auth/server-side/advanced-guide), [self-hosting](https://supabase.com/docs/guides/self-hosting), [UI blocks](https://supabase.com/ui), [Angular tutorial](https://supabase.com/docs/guides/getting-started/tutorials/with-angular), [pricing](https://supabase.com/pricing), [repository](https://github.com/supabase/auth)
- **Clerk:** [how it works](https://clerk.com/docs/guides/how-clerk-works/overview), [sign-in options](https://clerk.com/docs/guides/configure/auth-strategies/sign-up-sign-in-options), [enterprise connections](https://clerk.com/docs/guides/configure/auth-strategies/enterprise-connections/overview), [organizations](https://clerk.com/docs/guides/organizations/overview), [roles](https://clerk.com/docs/guides/organizations/control-access/roles-and-permissions), [components](https://clerk.com/docs/react/reference/components/overview.md), [SDKs](https://clerk.com/docs/reference/overview), [pricing](https://clerk.com/pricing)
- **ASP.NET Core Identity:** [introduction](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/identity), [API for single-page apps](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/identity-api-authorization), [passkeys](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/passkeys/), [MFA](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/mfa), [scaffolding](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/scaffold-identity), [roles](https://learn.microsoft.com/en-us/aspnet/core/security/authorization/roles), [choosing a solution](https://learn.microsoft.com/en-us/aspnet/core/security/how-to-choose-identity-solution), [repository](https://github.com/dotnet/aspnetcore)

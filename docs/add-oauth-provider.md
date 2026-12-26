# Add a login provider

This guide adds login with GitLab as an example. The code below compiles and passes the checks of this repository, but it has not been tried with a real GitLab account.

Before you start, check that the provider has these:

- The authorization code flow with PKCE (`S256`).
- A permanent account ID. An email address or a user name is not one, because it can move to another person.
- A statement whether it has **verified** the email address. Accounts are linked by email, so a provider that passes on unverified addresses would let anyone take over an account. If the provider does not say, return `null` as the email. Logins with it are then refused.

## 1. Add the keys to the configuration

In `apps/api/src/config/config.ts`, add the secret to `SECRET_KEYS`, the pair to `PAIRS`, and both to the schema:

```ts
const SECRET_KEYS = [/* … */ 'GITLAB_CLIENT_SECRET'] as const;

const PAIRS = [/* … */ ['GITLAB_CLIENT_ID', 'GITLAB_CLIENT_SECRET']] as const;

// in configSchema
GITLAB_CLIENT_ID: z.string().optional(),
GITLAB_CLIENT_SECRET: z.string().optional(),
```

`SECRET_KEYS` refuses a placeholder in production, and `PAIRS` a provider with only one of the two. Add both variables without a value to `.env.example`.

## 2. Describe the provider

Use a Passport strategy for the provider if there is a maintained one. For a provider with OpenID Connect, `passport-oauth2` is enough. So far it is only installed for the tests, so add it as a dependency: `pnpm --filter @auth-template/api add passport-oauth2`.

`apps/api/src/auth/oauth/gitlab.provider.ts`:

```ts
import { Strategy } from 'passport-oauth2';
import { z } from 'zod';
import {
  credentialsFrom,
  type OAuthProviderConfig,
  type OAuthStrategyOptions,
  type OAuthVerify,
} from './oauth-provider.js';

const profileSchema = z.object({
  sub: z.string().min(1).max(255),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
});

class GitLabStrategy extends Strategy {
  private readonly profileUrl: string;

  constructor(options: OAuthStrategyOptions, verify: OAuthVerify) {
    super({ ...options, scope: ['openid', 'email', 'profile'] }, verify);
    this.profileUrl = options.userProfileURL;
    // The default puts the access token into the URL.
    this._oauth2.useAuthorizationHeaderforGET(true);
  }

  override userProfile(accessToken: string, done: (error?: unknown, profile?: unknown) => void) {
    this._oauth2.get(this.profileUrl, accessToken, (error, body) => {
      // Null on success, although the types do not say so.
      if ((error as unknown) !== null) {
        done(new Error('The profile could not be read'));
        return;
      }
      let profile: unknown;
      try {
        profile = JSON.parse(String(body));
      } catch {
        done(new Error('The profile is not JSON'));
        return;
      }
      done(null, profile);
    });
  }
}

export const gitlab: OAuthProviderConfig = {
  name: 'gitlab',
  endpoints: {
    authorizationURL: 'https://gitlab.com/oauth/authorize',
    tokenURL: 'https://gitlab.com/oauth/token',
    userProfileURL: 'https://gitlab.com/oauth/userinfo',
  },
  credentials: (config) => credentialsFrom(config.GITLAB_CLIENT_ID, config.GITLAB_CLIENT_SECRET),
  createStrategy: (options, verify) => new GitLabStrategy(options, verify),
  toIdentity: (profile) => {
    const { sub, email, email_verified, name } = profileSchema.parse(profile);
    return {
      id: sub,
      verifiedEmail: email_verified && email ? email : null,
      displayName: name ?? null,
    };
  },
};
```

GitLab only sends the email if the user has made it public. Others cannot log in this way.

Never let an answer of the provider throw inside a callback, as `JSON.parse` would here without the `try`. It would stop the whole process.

## 3. Turn it on

Add it to the list in `apps/api/src/auth/oauth/oauth-providers.ts`:

```ts
export const oauthProviders: OAuthProviderConfig[] = [/* … */ gitlab];
```

The routes, cookies, account linking and audit events now work for it. No other code of the API changes.

For the label of the button, add the name to `LABELS` in `apps/web/src/app/auth/providers.ts`. Without it, the button says "Continue with gitlab".

## 4. Test it

Describe what GitLab answers in `apps/api/test/support/gitlab.stand-in.ts`:

```ts
export const gitlabStandIn: ProviderStandIn = {
  provider: gitlab,
  env: { GITLAB_CLIENT_ID: 'gitlab-id', GITLAB_CLIENT_SECRET: 'gitlab-test-secret' },
  loginPage: 'https://gitlab.com/oauth/authorize',
  scope: 'openid email profile',
  paths: { userProfileURL: '/gitlab/userinfo' },
  answers: {
    '/gitlab/userinfo': ({ id, email, verified, name }) => ({
      sub: String(id),
      email,
      email_verified: verified,
      name: name ?? undefined,
    }),
  },
};
```

Then add it to the list in `apps/api/test/support/real-providers.ts`. The tests in `oauth.e2e-spec.ts` for each provider then run for the new one too, among them an unverified email, which must be refused. A test fails while a provider has no stand-in.

## 5. Register the application

Create an OAuth application at the provider with the callback URL `<WEB_ORIGIN>/api/auth/gitlab/callback`, for local development `http://localhost:4200/api/auth/gitlab/callback`. Put the ID and the secret into `.env`, then log in once with a real account. The stand-in cannot show whether the real provider behaves as described.

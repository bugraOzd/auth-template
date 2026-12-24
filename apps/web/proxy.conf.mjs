// The browser only talks to the web origin, so the auth cookies stay same-site.
export default {
  '/api': {
    target: process.env.API_PROXY_TARGET ?? 'http://localhost:3000',
    pathRewrite: { '^/api': '' },
  },
};

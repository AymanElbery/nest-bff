export default () => ({
    port: parseInt(process.env.PORT || '3000', 10) || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    
    // Keycloak Configuration
    keycloak: {
      serverUrl: process.env.KEYCLOAK_SERVER_URL || 'http://localhost:8080',
      realm: process.env.KEYCLOAK_REALM || 'bff',
      clientId: process.env.KEYCLOAK_CLIENT_ID || 'bff-client',
      clientSecret: process.env.KEYCLOAK_CLIENT_SECRET || '',
    },
    
    // Redis Configuration
    redis: {
      host: process.env.REDIS_HOST || 'redis',
      port: parseInt(process.env.REDIS_PORT || '6379', 10) || 6379,
      password: process.env.REDIS_PASSWORD || '',
      db: parseInt(process.env.REDIS_DB || '0', 10) || 0,
    },
    
    // Session Configuration
    session: {
      ttl: parseInt(process.env.SESSION_TTL || '3600', 10) || 3600, // 1 hour
      cookieName: process.env.SESSION_COOKIE_NAME || 'SESSION_ID',
      cookieDomain: process.env.COOKIE_DOMAIN || 'localhost',
      secure: process.env.NODE_ENV === 'production',
    },
    
    // CORS Configuration
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:4200',
      credentials: true,
    },
    
    // Application URLs
    app: {
      frontendUrl: process.env.FRONTEND_URL || 'http://localhost:4200',
      backendUrl: process.env.BACKEND_URL || 'http://localhost:3000',
    },
  });
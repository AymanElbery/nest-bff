import * as crypto from 'crypto';

/**
 * PKCE (Proof Key for Code Exchange) utility functions
 * Implements RFC 7636 for OAuth 2.0 security enhancement
 */
export class PKCEUtil {
  /**
   * Generates a cryptographically random code verifier
   * Length: 43-128 characters (we use 128 for maximum security)
   */
  static generateCodeVerifier(): string {
    return this.base64URLEncode(crypto.randomBytes(96));
  }

  /**
   * Generates code challenge from verifier using S256 method
   * S256: BASE64URL(SHA256(ASCII(code_verifier)))
   */
  static generateCodeChallenge(verifier: string): string {
    const hash = crypto.createHash('sha256').update(verifier).digest();
    return this.base64URLEncode(hash);
  }

  /**
   * Base64URL encoding (RFC 4648)
   * Converts to base64 and replaces +/= with URL-safe characters
   */
  private static base64URLEncode(buffer: Buffer): string {
    return buffer
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  /**
   * Generates random state parameter for CSRF protection
   */
  static generateState(): string {
    return this.base64URLEncode(crypto.randomBytes(32));
  }
}
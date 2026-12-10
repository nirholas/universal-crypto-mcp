/**
 * Security utilities for XActions
 */

import crypto from 'crypto';

/**
 * The built-in secrets below exist only so local development works without
 * configuration. In production a missing JWT_SECRET is a deployment error:
 * anything encrypted or signed with a secret published in this repository is
 * readable and forgeable by anyone.
 */
function developmentSecret(value) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return value;
}

// Encryption key derived from JWT_SECRET
const getEncryptionKey = () => {
  const secret = process.env.JWT_SECRET || developmentSecret('xactions-default-key');
  return crypto.createHash('sha256').update(secret).digest();
};

const GCM_PREFIX = 'gcm';

/**
 * Encrypt sensitive data (like session cookies) with AES-256-GCM.
 * Output format: gcm:<12-byte iv hex>:<16-byte auth tag hex>:<ciphertext hex>
 */
export function encrypt(text) {
  if (!text) return null;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);

  return [GCM_PREFIX, iv.toString('hex'), cipher.getAuthTag().toString('hex'), encrypted.toString('hex')].join(':');
}

/**
 * Decrypt sensitive data. Reads the AES-256-GCM format written by encrypt()
 * and the legacy unauthenticated AES-256-CBC format (iv:ciphertext) so values
 * stored before the upgrade keep working. Re-encrypt legacy values on write.
 */
export function decrypt(encryptedText) {
  if (!encryptedText) return null;

  try {
    const parts = encryptedText.split(':');
    const key = getEncryptionKey();

    if (parts[0] === GCM_PREFIX && parts.length === 4) {
      const [, ivHex, tagHex, dataHex] = parts;
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
    }

    const [ivHex, encrypted] = parts;
    if (parts.length !== 2 || !ivHex || !encrypted) return null;

    const decipher = crypto.createDecipheriv('aes-256-cbc', key, Buffer.from(ivHex, 'hex'));
    return decipher.update(encrypted, 'hex', 'utf8') + decipher.final('utf8');
  } catch (e) {
    console.error('Decryption failed:', e.message);
    return null;
  }
}

/**
 * Escape HTML to prevent XSS
 */
export function escapeHtml(str) {
  if (!str) return '';
  const htmlEntities = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '/': '&#x2F;',
    '`': '&#x60;',
    '=': '&#x3D;'
  };
  return String(str).replace(/[&<>"'`=\/]/g, s => htmlEntities[s]);
}

/**
 * Generate CSRF token
 */
export function generateCsrfToken(sessionId) {
  const secret = process.env.JWT_SECRET || developmentSecret('xactions-csrf');
  return crypto
    .createHmac('sha256', secret)
    .update(sessionId + Date.now().toString())
    .digest('hex');
}

/**
 * Verify CSRF token
 */
export function verifyCsrfToken(token, sessionId) {
  // For now, just check it exists and is the right format
  // In production, you'd store and compare
  return token && token.length === 64;
}

/**
 * Sanitize user input for database
 */
export function sanitizeInput(str, maxLength = 1000) {
  if (!str) return '';
  return String(str)
    .trim()
    .slice(0, maxLength)
    .replace(/[\x00-\x1F\x7F]/g, ''); // Remove control characters
}

/**
 * Hash sensitive data for logging (don't log raw tokens)
 */
export function hashForLog(str) {
  if (!str) return 'null';
  return crypto.createHash('sha256').update(str).digest('hex').slice(0, 8) + '...';
}

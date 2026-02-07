import CryptoJS from 'crypto-js';

/**
 * AES-256 Encryption utility for data export/import
 */

// Generate a key from password using PBKDF2
function generateKey(password: string, salt: string): string {
  return CryptoJS.PBKDF2(password, salt, {
    keySize: 256 / 32,
    iterations: 100000,
    hasher: CryptoJS.algo.SHA256
  }).toString();
}

/**
 * Encrypt data with a password
 * @param data - Plain text data to encrypt
 * @param password - Password for encryption
 * @returns JSON string containing salt, iv, and encrypted data
 */
export function encrypt(data: string, password: string): string {
  const salt = CryptoJS.lib.WordArray.random(128 / 8).toString();
  const iv = CryptoJS.lib.WordArray.random(128 / 8).toString();
  const key = generateKey(password, salt);
  
  const encrypted = CryptoJS.AES.encrypt(data, CryptoJS.enc.Hex.parse(key), {
    iv: CryptoJS.enc.Hex.parse(iv),
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7
  });

  return JSON.stringify({
    salt,
    iv,
    ciphertext: encrypted.ciphertext.toString(CryptoJS.enc.Base64)
  });
}

/**
 * Decrypt data with a password
 * @param encryptedData - JSON string containing salt, iv, and encrypted data
 * @param password - Password for decryption
 * @returns Decrypted plain text
 */
export function decrypt(encryptedData: string, password: string): string {
  try {
    const payload = JSON.parse(encryptedData);
    const { salt, iv, ciphertext } = payload;
    
    const key = generateKey(password, salt);
    
    const decrypted = CryptoJS.AES.decrypt(
      {
        ciphertext: CryptoJS.enc.Base64.parse(ciphertext)
      } as CryptoJS.lib.CipherParams,
      CryptoJS.enc.Hex.parse(key),
      {
        iv: CryptoJS.enc.Hex.parse(iv),
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      }
    );

    return decrypted.toString(CryptoJS.enc.Utf8);
  } catch (error) {
    throw new Error('Decryption failed: Invalid password or corrupted data');
  }
}

/**
 * Hash a password for secure storage comparison
 */
export function hashPassword(password: string): string {
  return CryptoJS.SHA256(password).toString();
}

/**
 * Verify a password against a hash
 */
export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

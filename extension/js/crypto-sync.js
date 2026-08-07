
/* ===== MODULE: crypto-sync.js */
/* ================================================================
   modules/crypto-sync.js — End-to-End Encrypted Sync
   - AES-256-GCM encryption (Web Crypto API)
   - PBKDF2 key derivation from user password
   - Ciphertext stored on server, never decrypted there
   - Salt stored in localStorage, password never persisted
   ================================================================ */

(function (global) {
  "use strict";

  const CryptoSync = {
    PBKDF2_ITERATIONS: 100000,
    SALT_LENGTH: 16,
    IV_LENGTH: 12,
    KEY_LENGTH: 256,

    /* ---------- Key derivation ---------- */
    async deriveKey(password, salt) {
      const enc = new TextEncoder();
      const keyMaterial = await global.crypto.subtle.importKey(
        "raw",
        enc.encode(password),
        "PBKDF2",
        false,
        ["deriveKey"]
      );
      return global.crypto.subtle.deriveKey(
        {
          name: "PBKDF2",
          salt,
          iterations: this.PBKDF2_ITERATIONS,
          hash: "SHA-256",
        },
        keyMaterial,
        { name: "AES-GCM", length: this.KEY_LENGTH },
        false,
        ["encrypt", "decrypt"]
      );
    },

    /* ---------- Generate salt ---------- */
    generateSalt() {
      return global.crypto.getRandomValues(new Uint8Array(this.SALT_LENGTH));
    },

    /* ---------- Encrypt data ---------- */
    async encrypt(dataString, password) {
      const salt = this.generateSalt();
      const iv = global.crypto.getRandomValues(new Uint8Array(this.IV_LENGTH));
      const key = await this.deriveKey(password, salt);

      const enc = new TextEncoder();
      const plaintext = enc.encode(dataString);

      const ciphertext = await global.crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        plaintext
      );

      // Convert to base64
      return {
        ciphertext: this._arrayBufferToBase64(ciphertext),
        iv: this._arrayBufferToBase64(iv),
        salt: this._arrayBufferToBase64(salt),
        algorithm: "AES-256-GCM",
        kdf: "PBKDF2-SHA256",
        iterations: this.PBKDF2_ITERATIONS,
      };
    },

    /* ---------- Decrypt data ---------- */
    async decrypt(encryptedObj, password) {
      const salt = this._base64ToArrayBuffer(encryptedObj.salt);
      const iv = this._base64ToArrayBuffer(encryptedObj.iv);
      const ciphertext = this._base64ToArrayBuffer(encryptedObj.ciphertext);

      const key = await this.deriveKey(password, salt);

      const plaintext = await global.crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        key,
        ciphertext
      );

      const dec = new TextDecoder();
      return dec.decode(plaintext);
    },

    /* ---------- Encrypt DB JSON for sync ---------- */
    async encryptDB(DB, password, savedAt) {
      const payload = JSON.stringify({ db: DB, savedAt: savedAt || Date.now(), app: "star-reader-enc" });
      return await this.encrypt(payload, password);
    },

    /* ---------- Decrypt DB JSON from sync ---------- */
    async decryptDB(encryptedObj, password) {
      const jsonStr = await this.decrypt(encryptedObj, password);
      return JSON.parse(jsonStr);
    },

    /* ---------- Verify password ---------- */
    async verifyPassword(encryptedObj, password) {
      try {
        await this.decrypt(encryptedObj, password);
        return true;
      } catch {
        return false;
      }
    },

    /* ---------- Helpers ---------- */
    _arrayBufferToBase64(buffer) {
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
      return btoa(binary);
    },

    _base64ToArrayBuffer(base64) {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes.buffer;
    },

    /* ---------- Check if Web Crypto is available ---------- */
    isSupported() {
      return !!(global.crypto && global.crypto.subtle && global.crypto.subtle.encrypt);
    },
  };

  global.CryptoSync = CryptoSync;
})(window);


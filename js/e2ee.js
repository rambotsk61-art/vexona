/* VEXONA Client E2EE Helper (Standard Web Crypto API: ECDH P-256 + HKDF-SHA256 + AES-256-GCM)
 *
 * Honesty note:
 * - This module uses ONLY standard, reviewed Web Crypto API primitives (no custom crypto).
 * - Private keys are generated with extractable: false so they remain locked to the device context.
 * - For FULL production Signal Protocol (X3DH + Double Ratchet forward secrecy & post-compromise
 *   security + safety numbers), integrate `@signalapp/libsignal-client` against the backend key server
 *   at /api/v1/e2ee/devices/*.
 */

window.VEXONA_E2EE = (function() {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function toB64(bytes) {
    let bin = '';
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin);
  }

  function fromB64(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function generateDeviceIdentity() {
    if (!globalThis.crypto?.subtle) {
      throw new Error('Web Crypto SubtleCrypto kullanılamıyor (güvenli bağlam / HTTPS gerekir)');
    }
    const pair = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      false, // non-extractable private key stays on device
      ['deriveBits']
    );
    const pubRaw = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey));
    return {
      publicKey: pair.publicKey,
      privateKey: pair.privateKey,
      publicKeyB64: toB64(pubRaw),
    };
  }

  async function deriveAesKey(privateKey, peerPublicKey, infoLabel = 'vexona-e2ee-msg-v1') {
    const sharedBits = await crypto.subtle.deriveBits(
      { name: 'ECDH', public: peerPublicKey },
      privateKey,
      256
    );
    const hkdfKey = await crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: new Uint8Array(32),
        info: enc.encode(infoLabel),
      },
      hkdfKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptMessage(plaintext, senderPrivKey, recipientPubKey, aad = 'vexona-dm') {
    const aesKey = await deriveAesKey(senderPrivKey, recipientPubKey);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ctBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: enc.encode(aad) },
      aesKey,
      enc.encode(String(plaintext))
    );
    return {
      alg: 'ECDH-P256-HKDF-SHA256-AES256GCM',
      iv: toB64(iv),
      ciphertext: toB64(new Uint8Array(ctBuf)),
      aad,
    };
  }

  async function decryptMessage(envelope, recipientPrivKey, senderPubKey) {
    const aesKey = await deriveAesKey(recipientPrivKey, senderPubKey);
    const ptBuf = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: fromB64(envelope.iv),
        additionalData: enc.encode(envelope.aad || 'vexona-dm'),
      },
      aesKey,
      fromB64(envelope.ciphertext)
    );
    return dec.decode(ptBuf);
  }

  // Self-test: encrypt -> decrypt -> mutate 1 byte -> verify tamper rejection
  async function runSelfTest() {
    const alice = await generateDeviceIdentity();
    const bob = await generateDeviceIdentity();
    const sample = 'LOBIYOGO E2EE doğrulama mesajı';
    const env = await encryptMessage(sample, alice.privateKey, bob.publicKey, 'self-test');
    const decrypted = await decryptMessage(env, bob.privateKey, alice.publicKey);
    if (decrypted !== sample) throw new Error('E2EE çözümleme uyuşmazlığı');

    const ctBytes = fromB64(env.ciphertext);
    ctBytes[0] ^= 0xff;
    let tamperRejected = false;
    try {
      await decryptMessage({ ...env, ciphertext: toB64(ctBytes) }, bob.privateKey, alice.publicKey);
    } catch {
      tamperRejected = true;
    }
    if (!tamperRejected) throw new Error('E2EE bütünlük doğrulaması başarısız');
    return { ok: true, alg: env.alg, tamperRejected: true };
  }

  return {
    generateDeviceIdentity,
    encryptMessage,
    decryptMessage,
    runSelfTest,
  };
})();

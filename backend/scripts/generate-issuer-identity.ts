import { createPrivateKey, createPublicKey, generateKeyPairSync, randomUUID } from 'node:crypto';
import { agent } from '../src/veramo/agent.js';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function base58(bytes: Buffer): string {
  let number = BigInt(`0x${bytes.toString('hex')}`);
  let encoded = '';
  while (number > 0n) {
    const remainder = Number(number % 58n);
    number /= 58n;
    encoded = alphabet[remainder] + encoded;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    encoded = `1${encoded}`;
  }
  return encoded;
}

async function main() {
  // did:key's Ed25519 multicodec prefix is 0xed01. Veramo's local KMS stores
  // Ed25519 private material as the 32-byte seed followed by the 32-byte public key.
  const pair = generateKeyPairSync('ed25519');
  const privateDer = pair.privateKey.export({ format: 'der', type: 'pkcs8' });
  const publicDer = pair.publicKey.export({ format: 'der', type: 'spki' });
  const seed = privateDer.subarray(privateDer.length - 32);
  const publicKey = publicDer.subarray(publicDer.length - 32);
  const fingerprint = `z${base58(Buffer.concat([Buffer.from([0xed, 0x01]), publicKey]))}`;
  const did = `did:key:${fingerprint}`;
  const keyId = `${did}#${fingerprint}`;
  const privateKeyHex = Buffer.concat([seed, publicKey]).toString('hex');

  const managedKey = await agent.keyManagerImport({
    kid: keyId,
    type: 'Ed25519',
    kms: 'local',
    privateKeyHex,
  });
  await agent.didManagerImport({
    did,
    provider: 'did:key',
    controllerKeyId: managedKey.kid,
    keys: [{ ...managedKey, privateKeyHex }],
    services: [],
  });

  const jwt = await agent.createVerifiableCredential({
    credential: {
      id: `urn:uuid:${randomUUID()}`,
      issuer: { id: did },
      issuanceDate: new Date().toISOString(),
      credentialSubject: { id: did, localTest: true },
    },
    proofFormat: 'jwt',
  });
  const verification = await agent.verifyCredential({ credential: jwt });
  if (!verification.verified) {
    throw new Error('Generated identity failed Veramo sign/verify check. No values were printed.');
  }

  if (process.argv.includes('--check')) {
    console.log('Temporary Ed25519 identity passed local Veramo sign/verify check. No key values printed.');
    return;
  }

  console.log('TEMPORARY LOCAL TEST IDENTITY — NOT FOR PRODUCTION.');
  console.log('Use only with a separate development Supabase project. Backend startup updates the NIT issuer and trust-registry records.');
  console.log('Keep ISSUER_PRIVATE_KEY_HEX out of chat, source control, frontend variables, and shared/prod environments.');
  console.log('\nCopy these three lines into backend/.env:\n');
  console.log(`ISSUER_DID=${did}`);
  console.log(`ISSUER_KEY_ID=${keyId}`);
  console.log(`ISSUER_PRIVATE_KEY_HEX=${privateKeyHex}`);
}

main().catch((error) => {
  console.error('Could not generate a temporary issuer identity:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

import { createMessage, readKey, readKeys, readSignature, verify } from 'openpgp';
import { api, bounded, check, shaPattern, type Account, type Commit, type Verification } from './github';

const accountKeys = new Map<number, Promise<string[]>>();
const accountLogin = /^[A-Za-z0-9-]{1,39}$/;

export async function verifyOpenPgp(record: Verification, keys: string[]) {
  check(record.verified && record.reason === 'valid' && record.payload !== null &&
    record.signature !== null && record.signature.startsWith('-----BEGIN PGP SIGNATURE-----'), 'GitHub-verified OpenPGP signature required');
  check(keys.length > 0, 'No authorized OpenPGP keys');
  const verificationKeys = (await Promise.all(keys.map(armoredKeys => readKeys({ armoredKeys })))).flat();
  const signature = await readSignature({ armoredSignature: record.signature });
  const result = await verify({
    message: await createMessage({ binary: Buffer.from(record.payload, 'utf8') }),
    signature, verificationKeys, format: 'binary',
  });
  check(result.signatures.length === 1, 'Expected one OpenPGP signature');
  try {
    await result.signatures[0].verified;
  } catch {
    throw new Error('Invalid or unauthorized OpenPGP signature');
  }
  return result.signatures[0].keyID.toHex();
}

async function keysForAccount(id: number) {
  const account = await api<Account>(`/user/${id}`);
  check(account.id === id && accountLogin.test(account.login) && account.type === 'User', 'Unexpected signing account');
  const keys = await api<{ raw_key: string | null }[]>(`/users/${account.login}/gpg_keys?per_page=100`);
  check(keys.length < 100, 'Signing key list exceeds supported limit');
  const current = await api<Account>(`/users/${account.login}`);
  check(current.id === id, 'Signing account changed during verification');
  return keys.flatMap(key => key.raw_key ? [key.raw_key] : []);
}

export async function verifyCommit(repository: string, revision: string, accountId: number | 'github-merge') {
  check(shaPattern.test(revision), 'Expected a full commit SHA');
  const commit = await api<Commit>(`${repository}/git/commits/${revision}`);
  check(commit.sha === revision && shaPattern.test(commit.tree.sha), 'Commit identity mismatch');
  check(commit.verification.payload?.startsWith(`tree ${commit.tree.sha}\n`), 'Signed tree mismatch');
  let keys: string[];
  if (accountId === 'github-merge') {
    const armoredKeys = await bounded(new URL('https://github.com/web-flow.gpg'), 100_000);
    const trusted = (await readKeys({ armoredKeys })).filter(key =>
      ['968479A1AFF927E37D1A566BB5690EEEBB952194', '5DE3E0509C47EA3CF04A42D34AEE18F83AFDEB23'].includes(key.getFingerprint().toUpperCase()));
    keys = trusted.map(key => key.armor());
  } else {
    let pending = accountKeys.get(accountId);
    if (!pending) {
      pending = keysForAccount(accountId);
      accountKeys.set(accountId, pending);
    }
    keys = await pending;
  }
  const signer = await verifyOpenPgp(commit.verification, keys);
  return { commit, signer };
}

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Support separate repository secrets or a single multiline DEPLOY secret.
// Only read the named fields. Never run configuration as shell commands.
const env = process.env;
const fields = {};
for (const entry of (env.DEPLOY || '').replaceAll('\r', '').split(/(?=^DEPLOY_\w+\s*=)/m)) {
    const match = entry.match(/^DEPLOY_(HOST|USER|PORT|SSH_KEY|KNOWN_HOSTS)\s*=\s*([^]*)$/);
    if (match) fields[match[1]] = match[2].trim().replace(/^(['"])([^]*)\1$/, '$2');
}
const value = name => (env['DEPLOY_' + name] || fields[name] || '').trim();
const host = value('HOST');
const user = value('USER');
const port = value('PORT') || '22';
const key = value('SSH_KEY').replaceAll('\\n', '\n');
const known = value('KNOWN_HOSTS').replaceAll('\\n', '\n');

if (!/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(host)) throw Error('Missing or invalid DEPLOY_HOST');
if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(user)) throw Error('Missing or invalid DEPLOY_USER');
if (!/^\d{1,5}$/.test(port) || +port < 1 || +port > 65535) throw Error('Invalid DEPLOY_PORT');
if (!/^-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/.test(key)) throw Error('Missing or invalid DEPLOY_SSH_KEY');
if (!known || known.startsWith('<')) throw Error('Missing or invalid DEPLOY_KNOWN_HOSTS');

if (env.GITHUB_ACTIONS === 'true') {
    console.log('::add-mask::' + host);
    console.log('::add-mask::' + user);
}

const dir = join(env.RUNNER_TEMP, 'tradecamp-ssh');
mkdirSync(dir, { mode: 0o700 });
function save(file, contents) {
    writeFileSync(join(dir, file), contents + '\n', { mode: 0o600, flag: 'wx' });
}
save('key', key);
save('known_hosts', known);
save('config', [
    'Host tradecamp',
    '  HostName ' + host,
    '  User ' + user,
    '  Port ' + port,
    '  IdentityFile "' + join(dir, 'key') + '"',
    '  UserKnownHostsFile "' + join(dir, 'known_hosts') + '"',
    '  StrictHostKeyChecking yes',
    '  IdentitiesOnly yes',
    '  BatchMode yes',
    '  ConnectTimeout 15',
].join('\n'));

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 256;

export async function hashAdminPassword(password: string): Promise<string> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Password must be at most ${MAX_PASSWORD_LENGTH} characters`);
  }

  return Bun.password.hash(password, { algorithm: 'argon2id' });
}

export function parsePipedPassword(text: string): string {
  const [first = '', ...rest] = text.split(/\r?\n/);

  if (rest.some((line) => line.trim() !== '')) {
    throw new Error('Input must contain a single line');
  }

  return first;
}

export function envFileLine(hash: string): string {
  return `ADMIN_PASSWORD_HASH=${hash.replaceAll('$', '\\$')}`;
}

function readHidden(label: string): Promise<string> {
  const stdin = process.stdin;

  if (!stdin.isTTY) {
    return new Response(Bun.stdin.stream()).text().then(parsePipedPassword);
  }

  process.stderr.write(label);

  return new Promise((resolve, reject) => {
    let value = '';

    const done = (result: string | Error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off('data', onData);
      process.stderr.write('\n');

      if (result instanceof Error) {
        reject(result);
      } else {
        resolve(result);
      }
    };

    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\r' || char === '\n' || char === '\u0004') {
          return done(value);
        }

        if (char === '\u0003') {
          return done(new Error('Cancelled'));
        }

        if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
        } else {
          value += char;
        }
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

if (import.meta.main) {
  try {
    const password = await readHidden('Admin password: ');
    const hash = await hashAdminPassword(password);

    console.log(hash);
    console.error(`For apps/api/.env.local:\n${envFileLine(hash)}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Could not hash the password');
    process.exit(1);
  }
}

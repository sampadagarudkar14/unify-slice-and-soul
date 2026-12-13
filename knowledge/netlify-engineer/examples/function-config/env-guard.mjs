// Fail-closed guard for required secrets. Reports variable NAMES only, never values.
export class MissingEnvError extends Error {
  constructor(missing) {
    super(`missing required environment variables: ${missing.join(', ')}`);
    this.missing = missing;
  }
}

export function missingEnv(names, env) {
  return names.filter((n) => typeof env[n] !== 'string' || env[n].trim() === '');
}

export function requireEnv(names, env) {
  const missing = missingEnv(names, env);
  if (missing.length) throw new MissingEnvError(missing);
  return Object.fromEntries(names.map((n) => [n, env[n]]));
}

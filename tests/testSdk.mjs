import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
export const sqlite = new DatabaseSync(':memory:');
function query(statement) {
  const [text, ...params] =
    typeof statement === 'string' ? [statement] : statement;
  return sqlite.prepare(text).all(...params);
}
globalThis.testSdk = {
  sql: (parts, ...values) =>
    values.reduce(
      ([text, ...params], value, i) => {
        const [fragment, ...args] = Array.isArray(value) ? value : ['?', value];
        return [text + fragment + parts[i + 1], ...params, ...args];
      },
      [parts[0]],
    ),
  db: {
    all: query,
    get: (statement) => query(statement)[0],
    run: (statement) => ({ rows: query(statement) }),
  },
  EndpointError: class extends Error {
    constructor(message, { code }) {
      super(message);
      this.code = code;
    }
  },
};
export const hooks = registerHooks({
  resolve(specifier, ctx, next) {
    if (specifier === 'sdk' || specifier === 'sdk/db') {
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export const {db,sql,EndpointError,api,tasks}=globalThis.testSdk',
      };
    }
    const result = next(specifier, ctx);
    if (result.url.startsWith(new URL('../tgcloud/', import.meta.url).href)) {
      return { ...result, format: 'module' };
    }
    return result;
  },
});

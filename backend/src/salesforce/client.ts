import jsforce, { Connection } from 'jsforce';
import config from '../config/env';

// -----------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------

type SFRecord = Record<string, unknown>;

interface QueryResult<T> {
  records: T[];
  totalSize: number;
  done: boolean;
}

// -----------------------------------------------------------------------
// Singleton connection cache
// -----------------------------------------------------------------------

let _connection: Connection | null = null;
let _connectionPromise: Promise<Connection> | null = null;

/**
 * Returns a cached, authorized jsforce Connection.
 * Uses JWT Bearer Flow (server-to-server).
 * Re-authorizes automatically if the access token has expired.
 */
export async function getSFConnection(): Promise<Connection> {
  // If we already have a connection attempt in flight, wait for it
  if (_connectionPromise) {
    return _connectionPromise;
  }

  // If we have a live connection reuse it
  if (_connection) {
    return _connection;
  }

  _connectionPromise = (async (): Promise<Connection> => {
    const privateKey = Buffer.from(
      config.sf.privateKeyBase64,
      'base64'
    ).toString('ascii');

    const conn = new jsforce.Connection({
      oauth2: new jsforce.OAuth2({
        loginUrl: config.sf.loginUrl,
        clientId: config.sf.clientId,
        redirectUri: 'https://login.salesforce.com/services/oauth2/callback',
      }),
      instanceUrl: config.sf.loginUrl,
    });

    // JWT Bearer Flow
    await (conn as any).authorize({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: buildJWTAssertion(privateKey),
    });

    _connection = conn;
    _connectionPromise = null;

    console.info('[SF] Connection established via JWT Bearer Flow');
    return conn;
  })();

  try {
    return await _connectionPromise;
  } catch (err) {
    _connectionPromise = null;
    _connection = null;
    throw err;
  }
}

/**
 * Build the signed JWT assertion for the Bearer Flow.
 * We use the jsonwebtoken library directly here so that jsforce internals
 * don't need to be patched.
 */
function buildJWTAssertion(privateKey: string): string {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const jwt = require('jsonwebtoken') as typeof import('jsonwebtoken');
  const now = Math.floor(Date.now() / 1000);

  return jwt.sign(
    {
      iss: config.sf.clientId,
      sub: config.sf.username,
      aud: config.sf.loginUrl,
      exp: now + 300, // 5 minutes
    },
    privateKey,
    { algorithm: 'RS256' }
  );
}

// -----------------------------------------------------------------------
// Helpers — reset the cached connection (e.g. after an auth error)
// -----------------------------------------------------------------------
export function resetSFConnection(): void {
  _connection = null;
  _connectionPromise = null;
}

// -----------------------------------------------------------------------
// Query helper
// -----------------------------------------------------------------------

/**
 * Execute a SOQL query and return typed records.
 * Automatically retries once with a fresh connection on INVALID_SESSION_ID.
 */
export async function sfQuery<T>(soql: string): Promise<T[]> {
  let conn: Connection;
  try {
    conn = await getSFConnection();
    const result = await conn.query<any>(soql);
    return result.records as T[];
  } catch (err: any) {
    if (err?.errorCode === 'INVALID_SESSION_ID') {
      console.warn('[SF] Session expired — reconnecting');
      resetSFConnection();
      conn = await getSFConnection();
      const result = await conn.query<any>(soql);
      return result.records as T[];
    }
    console.error('[SF] Query error:', err?.message ?? err);
    throw err;
  }
}

/**
 * Return the first result of a SOQL query, or null if empty.
 */
export async function sfGetOne<T>(soql: string): Promise<T | null> {
  const records = await sfQuery<T>(soql);
  return records.length > 0 ? (records[0] as T) : null;
}

// -----------------------------------------------------------------------
// DML helpers
// -----------------------------------------------------------------------

/**
 * Create a record in Salesforce.
 * Returns the new record's Id.
 */
export async function sfCreate(
  objectName: string,
  record: SFRecord
): Promise<string> {
  const conn = await getSFConnection();
  try {
    const result = await (conn as any).sobject(objectName).create(record);
    if (!result.success) {
      throw new Error(
        `[SF] Create failed on ${objectName}: ${JSON.stringify(result.errors)}`
      );
    }
    return result.id as string;
  } catch (err: any) {
    console.error(`[SF] Create error on ${objectName}:`, err?.message ?? err);
    throw err;
  }
}

/**
 * Update fields on an existing Salesforce record.
 */
export async function sfUpdate(
  objectName: string,
  id: string,
  fields: SFRecord
): Promise<void> {
  const conn = await getSFConnection();
  try {
    const result = await (conn as any)
      .sobject(objectName)
      .update({ Id: id, ...fields });
    if (!result.success) {
      throw new Error(
        `[SF] Update failed on ${objectName}/${id}: ${JSON.stringify(result.errors)}`
      );
    }
  } catch (err: any) {
    console.error(`[SF] Update error on ${objectName}/${id}:`, err?.message ?? err);
    throw err;
  }
}

/**
 * Delete a record from Salesforce.
 */
export async function sfDelete(objectName: string, id: string): Promise<void> {
  const conn = await getSFConnection();
  try {
    const result = await (conn as any).sobject(objectName).destroy(id);
    if (!result.success) {
      throw new Error(
        `[SF] Delete failed on ${objectName}/${id}: ${JSON.stringify(result.errors)}`
      );
    }
  } catch (err: any) {
    console.error(`[SF] Delete error on ${objectName}/${id}:`, err?.message ?? err);
    throw err;
  }
}

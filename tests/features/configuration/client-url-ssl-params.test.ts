import { Configuration } from '@mikro-orm/core';
import { MySqlDriver } from '@mikro-orm/mysql';
import { MariaDbDriver } from '@mikro-orm/mariadb';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { MsSqlDriver } from '@mikro-orm/mssql';

function getConnectionOptions(driver: any, clientUrl: string, extra = {}) {
  const config = new Configuration({ driver, clientUrl, logger: jest.fn(), ...extra } as any, false);
  return new driver(config).getConnection().getKnexOptions(driver.name).connection;
}

describe('ssl params in clientUrl', () => {

  test('postgres maps sslmode to the pg ssl option', () => {
    const url = 'postgresql://user:secret@127.0.0.1:1234/db_name';
    expect(getConnectionOptions(PostgreSqlDriver, url)).not.toHaveProperty('ssl');
    expect(getConnectionOptions(PostgreSqlDriver, `${url}?sslmode=verify-full`).ssl).toEqual({});
    expect(getConnectionOptions(PostgreSqlDriver, `${url}?sslmode=no-verify`).ssl).toEqual({ rejectUnauthorized: false });
    expect(getConnectionOptions(PostgreSqlDriver, `${url}?sslmode=disable`).ssl).toBe(false);
    expect(getConnectionOptions(PostgreSqlDriver, `${url}?ssl=true`).ssl).toBe(true);
    expect(getConnectionOptions(PostgreSqlDriver, `${url}?schema=foo&sslmode=verify-full`)).toMatchObject({
      host: '127.0.0.1',
      port: 1234,
      user: 'user',
      password: 'secret',
      database: 'db_name',
      ssl: {},
    });
  });

  test('postgres keeps explicit connection options and driverOptions over the url', () => {
    const url = 'postgresql://user:secret@127.0.0.1:1234/db_name?sslmode=verify-full';
    const driverOptions = (ssl: unknown) => ({ driverOptions: { connection: { ssl } } });
    expect(getConnectionOptions(PostgreSqlDriver, url, driverOptions({ ca: 'cert' })).ssl).toEqual({ ca: 'cert' });
    expect(getConnectionOptions(PostgreSqlDriver, url, driverOptions(false)).ssl).toBe(false);
    expect(getConnectionOptions(PostgreSqlDriver, url, { host: '127.0.0.10' })).toMatchObject({
      host: '127.0.0.10',
      ssl: {},
    });
  });

  test.each([
    ['mysql', MySqlDriver],
    ['mariadb', MariaDbDriver],
  ])('%s maps the ssl param to the client ssl option', (_, driver) => {
    const url = 'mysql://user:secret@127.0.0.1:3308/db_name';
    const driverOptions = { driverOptions: { connection: { ssl: { ca: 'cert' } } } };
    expect(getConnectionOptions(driver, url)).not.toHaveProperty('ssl');
    expect(getConnectionOptions(driver, `${url}?ssl=true`).ssl).toBe(true);
    expect(getConnectionOptions(driver, `${url}?ssl={"rejectUnauthorized":true}`).ssl).toEqual({ rejectUnauthorized: true });
    // the mariadb client has no ssl profiles and would read a plain string as `false`
    expect(getConnectionOptions(driver, `${url}?ssl=Amazon RDS`).ssl).toBe(driver === MariaDbDriver ? true : 'Amazon RDS');
    expect(getConnectionOptions(driver, `${url}?ssl={"rejectUnauthorized":true}`, driverOptions).ssl).toEqual({
      rejectUnauthorized: true,
      ca: 'cert',
    });
    expect(() => getConnectionOptions(driver, `${url}?sslmode=require`)).toThrow(/`sslmode` parameter .* is not supported/);
    expect(() => getConnectionOptions(driver, `${url}?ssl-mode=REQUIRED`)).toThrow(/`ssl-mode` parameter .* is not supported/);
  });

  test('mssql maps the encrypt and trustServerCertificate params to the connection options', () => {
    const url = 'mssql://user:secret@127.0.0.1:1433/db_name';
    expect(getConnectionOptions(MsSqlDriver, url)).not.toHaveProperty('encrypt');
    expect(getConnectionOptions(MsSqlDriver, url).options).not.toHaveProperty('trustServerCertificate');
    expect(getConnectionOptions(MsSqlDriver, `${url}?encrypt=true`).encrypt).toBe(true);
    expect(getConnectionOptions(MsSqlDriver, `${url}?encrypt=false`).encrypt).toBe(false);
    expect(getConnectionOptions(MsSqlDriver, `${url}?schema=foo&encrypt=true`).encrypt).toBe(true);
    expect(getConnectionOptions(MsSqlDriver, `${url}?encrypt=strict`).encrypt).toBe('strict');
    expect(getConnectionOptions(MsSqlDriver, `${url}?Encrypt=True&TrustServerCertificate=True`)).toMatchObject({
      encrypt: true,
      options: { trustServerCertificate: true },
    });
    expect(getConnectionOptions(MsSqlDriver, `${url}?encrypt=true`, { driverOptions: { connection: { encrypt: false } } }).encrypt).toBe(false);
    expect(() => getConnectionOptions(MsSqlDriver, `${url}?encrypt=yes`)).toThrow(/Invalid value 'yes' .* `encrypt` parameter/);
    expect(() => getConnectionOptions(MsSqlDriver, `${url}?trustServerCertificate=strict`)).toThrow(/Invalid value 'strict' .* `trustServerCertificate` parameter/);
  });

});

import { invoke } from "@tauri-apps/api/core";
import type { Connection, TableInfo, QueryResult, RedisKeyInfo } from "./types";

export async function dbConnect(conn: Connection): Promise<void> {
  return invoke("db_connect", {
    id: conn.id,
    dbType: conn.type,
    host: conn.host,
    port: conn.port,
    username: conn.username,
    password: conn.password,
    database: conn.database,
    filename: conn.filename,
    dbIndex: conn.dbIndex,
  });
}

export async function dbDisconnect(id: string): Promise<void> {
  return invoke("db_disconnect", { id });
}

export async function dbTestConnection(conn: Connection): Promise<void> {
  return invoke("db_test_connection", {
    dbType: conn.type,
    host: conn.host,
    port: conn.port,
    username: conn.username,
    password: conn.password,
    database: conn.database,
    filename: conn.filename,
    dbIndex: conn.dbIndex,
  });
}

export async function dbListDatabases(id: string): Promise<string[]> {
  return invoke("db_list_databases", { id });
}

export async function dbListTables(id: string, database: string): Promise<TableInfo[]> {
  return invoke("db_list_tables", { id, database });
}

export async function dbQuery(
  id: string,
  sql: string,
  database?: string,
): Promise<QueryResult> {
  return invoke("db_query", { id, sql, database: database ?? null });
}

export async function redisListKeys(id: string, pattern: string): Promise<RedisKeyInfo[]> {
  return invoke("redis_list_keys", { id, pattern });
}

export async function redisGetValue(id: string, key: string): Promise<string> {
  return invoke("redis_get_value", { id, key });
}

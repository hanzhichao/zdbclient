use std::collections::HashMap;
use std::time::Instant;
use tokio::sync::Mutex;
use serde::{Deserialize, Serialize};
use sqlx::{Column, Row, TypeInfo};

// ── Types ──────────────────────────────────────────────────────────────────

#[derive(Serialize, Deserialize, Clone)]
pub struct TableInfo {
    pub name: String,
    pub table_type: String,
    pub rows: Option<i64>,
    pub size: Option<String>,
    pub engine: Option<String>,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
    pub collation: Option<String>,
    pub comment: Option<String>,
}

#[derive(Serialize)]
pub struct QueryResult {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<Option<String>>>,
    pub rows_affected: Option<u64>,
    pub execution_time_ms: u64,
}

#[derive(Serialize)]
pub struct RedisKeyInfo {
    pub key: String,
    pub key_type: String,
    pub ttl: i64,
}

// ── Connection pool enum ───────────────────────────────────────────────────

pub enum DbPool {
    MySql(sqlx::MySqlPool),
    Postgres(sqlx::PgPool),
    Sqlite(sqlx::SqlitePool),
    Redis(redis::Client),
}

// ── App state ──────────────────────────────────────────────────────────────

pub struct AppState {
    pub connections: Mutex<HashMap<String, DbPool>>,
}

// ── Value extraction helpers ───────────────────────────────────────────────

fn mysql_col_to_string(row: &sqlx::mysql::MySqlRow, i: usize) -> Option<String> {
    use sqlx::mysql::MySqlRow;
    let type_name = row.column(i).type_info().name().to_lowercase();

    // null check via raw value
    if let Ok(raw) = row.try_get_raw(i) {
        use sqlx::ValueRef;
        if raw.is_null() {
            return None;
        }
    }

    if type_name.contains("int") || type_name == "year" {
        if let Ok(Some(v)) = row.try_get::<Option<i64>, _>(i) {
            return Some(v.to_string());
        }
        if let Ok(Some(v)) = row.try_get::<Option<u64>, _>(i) {
            return Some(v.to_string());
        }
    }
    if type_name == "float" || type_name == "double" {
        if let Ok(Some(v)) = row.try_get::<Option<f64>, _>(i) {
            return Some(v.to_string());
        }
    }
    if type_name == "bit" {
        if let Ok(Some(v)) = row.try_get::<Option<u64>, _>(i) {
            return Some(v.to_string());
        }
    }
    if type_name.contains("blob") || type_name == "binary" || type_name == "varbinary" {
        if let Ok(Some(v)) = row.try_get::<Option<Vec<u8>>, _>(i) {
            return Some(format!("<binary:{}>", v.len()));
        }
    }
    // Default: string (varchar, char, text, decimal, date, datetime, enum, json, etc.)
    if let Ok(Some(v)) = row.try_get::<Option<String>, _>(i) {
        return Some(v);
    }
    Some("<unknown>".to_string())
}

fn pg_col_to_string(row: &sqlx::postgres::PgRow, i: usize) -> Option<String> {
    if let Ok(raw) = row.try_get_raw(i) {
        use sqlx::ValueRef;
        if raw.is_null() {
            return None;
        }
    }
    let type_name = row.column(i).type_info().name().to_lowercase();

    if type_name == "bool" {
        if let Ok(Some(v)) = row.try_get::<Option<bool>, _>(i) {
            return Some(v.to_string());
        }
    }
    if ["int2", "int4", "int8", "oid"].contains(&type_name.as_str()) {
        if let Ok(Some(v)) = row.try_get::<Option<i64>, _>(i) {
            return Some(v.to_string());
        }
    }
    if type_name == "float4" || type_name == "float8" {
        if let Ok(Some(v)) = row.try_get::<Option<f64>, _>(i) {
            return Some(v.to_string());
        }
    }
    if type_name == "bytea" {
        if let Ok(Some(v)) = row.try_get::<Option<Vec<u8>>, _>(i) {
            return Some(format!("<bytea:{}>", v.len()));
        }
    }
    if let Ok(Some(v)) = row.try_get::<Option<String>, _>(i) {
        return Some(v);
    }
    Some("<unknown>".to_string())
}

fn sqlite_col_to_string(row: &sqlx::sqlite::SqliteRow, i: usize) -> Option<String> {
    if let Ok(raw) = row.try_get_raw(i) {
        use sqlx::ValueRef;
        if raw.is_null() {
            return None;
        }
    }
    // SQLite has dynamic types; try integer, then real, then text
    if let Ok(Some(v)) = row.try_get::<Option<i64>, _>(i) {
        return Some(v.to_string());
    }
    if let Ok(Some(v)) = row.try_get::<Option<f64>, _>(i) {
        return Some(v.to_string());
    }
    if let Ok(Some(v)) = row.try_get::<Option<String>, _>(i) {
        return Some(v);
    }
    if let Ok(Some(v)) = row.try_get::<Option<Vec<u8>>, _>(i) {
        return Some(format!("<blob:{}>", v.len()));
    }
    Some("<unknown>".to_string())
}

// ── Connection URL builders ────────────────────────────────────────────────

fn build_mysql_url(host: &str, port: u16, user: &str, pass: &str, db: &str) -> String {
    let encoded_pass = urlencoding(pass);
    let encoded_user = urlencoding(user);
    if db.is_empty() {
        format!("mysql://{}:{}@{}:{}/", encoded_user, encoded_pass, host, port)
    } else {
        format!("mysql://{}:{}@{}:{}/{}", encoded_user, encoded_pass, host, port, db)
    }
}

fn build_pg_url(host: &str, port: u16, user: &str, pass: &str, db: &str) -> String {
    let encoded_pass = urlencoding(pass);
    let encoded_user = urlencoding(user);
    let database = if db.is_empty() { "postgres" } else { db };
    format!("postgres://{}:{}@{}:{}/{}", encoded_user, encoded_pass, host, port, database)
}

fn urlencoding(s: &str) -> String {
    s.chars()
        .map(|c| match c {
            '@' => "%40".to_string(),
            ':' => "%3A".to_string(),
            '/' => "%2F".to_string(),
            '?' => "%3F".to_string(),
            '#' => "%23".to_string(),
            ' ' => "%20".to_string(),
            _ => c.to_string(),
        })
        .collect()
}

// ── Tauri commands ─────────────────────────────────────────────────────────

#[tauri::command]
async fn db_connect(
    state: tauri::State<'_, AppState>,
    id: String,
    db_type: String,
    host: String,
    port: u16,
    username: String,
    password: String,
    database: String,
    filename: String,
    db_index: i64,
) -> Result<(), String> {
    let pool = match db_type.as_str() {
        "mysql" => {
            let url = build_mysql_url(&host, port, &username, &password, &database);
            let p = sqlx::MySqlPool::connect(&url).await.map_err(|e| e.to_string())?;
            DbPool::MySql(p)
        }
        "postgresql" => {
            let url = build_pg_url(&host, port, &username, &password, &database);
            let p = sqlx::PgPool::connect(&url).await.map_err(|e| e.to_string())?;
            DbPool::Postgres(p)
        }
        "sqlite" => {
            let path = if filename.is_empty() { ":memory:" } else { &filename };
            let url = format!("sqlite://{}", path);
            let p = sqlx::SqlitePool::connect(&url).await.map_err(|e| e.to_string())?;
            DbPool::Sqlite(p)
        }
        "redis" => {
            let pass_part = if password.is_empty() {
                String::new()
            } else {
                format!(":{}@", urlencoding(&password))
            };
            let url = format!("redis://{}{}:{}/{}", pass_part, host, port, db_index);
            let client = redis::Client::open(url).map_err(|e| e.to_string())?;
            // Test connection
            let mut conn = client.get_multiplexed_tokio_connection().await.map_err(|e| e.to_string())?;
            redis::cmd("PING").query_async::<String>(&mut conn).await.map_err(|e| e.to_string())?;
            DbPool::Redis(client)
        }
        "mongodb" => {
            return Err("MongoDB support coming soon".to_string());
        }
        _ => return Err(format!("Unknown database type: {}", db_type)),
    };

    state.connections.lock().await.insert(id, pool);
    Ok(())
}

#[tauri::command]
async fn db_disconnect(state: tauri::State<'_, AppState>, id: String) -> Result<(), String> {
    state.connections.lock().await.remove(&id);
    Ok(())
}

#[tauri::command]
async fn db_test_connection(
    db_type: String,
    host: String,
    port: u16,
    username: String,
    password: String,
    database: String,
    filename: String,
    db_index: i64,
) -> Result<(), String> {
    match db_type.as_str() {
        "mysql" => {
            let url = build_mysql_url(&host, port, &username, &password, &database);
            let p = sqlx::MySqlPool::connect(&url).await.map_err(|e| e.to_string())?;
            p.close().await;
        }
        "postgresql" => {
            let url = build_pg_url(&host, port, &username, &password, &database);
            let p = sqlx::PgPool::connect(&url).await.map_err(|e| e.to_string())?;
            p.close().await;
        }
        "sqlite" => {
            let path = if filename.is_empty() { ":memory:" } else { &filename };
            let url = format!("sqlite://{}", path);
            sqlx::SqlitePool::connect(&url).await.map_err(|e| e.to_string())?;
        }
        "redis" => {
            let pass_part = if password.is_empty() {
                String::new()
            } else {
                format!(":{}@", urlencoding(&password))
            };
            let url = format!("redis://{}{}:{}/{}", pass_part, host, port, db_index);
            let client = redis::Client::open(url).map_err(|e| e.to_string())?;
            let mut conn = client.get_multiplexed_tokio_connection().await.map_err(|e| e.to_string())?;
            redis::cmd("PING").query_async::<String>(&mut conn).await.map_err(|e| e.to_string())?;
        }
        "mongodb" => {
            return Err("MongoDB support coming soon".to_string());
        }
        _ => return Err(format!("Unknown database type: {}", db_type)),
    }
    Ok(())
}

#[tauri::command]
async fn db_list_databases(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<Vec<String>, String> {
    let conns = state.connections.lock().await;
    let pool = conns.get(&id).ok_or("Connection not found")?;

    match pool {
        DbPool::MySql(p) => {
            let rows = sqlx::query("SHOW DATABASES")
                .fetch_all(p)
                .await
                .map_err(|e| e.to_string())?;
            let dbs: Vec<String> = rows.iter().map(|r| r.get::<String, _>(0)).collect();
            Ok(dbs)
        }
        DbPool::Postgres(p) => {
            let rows = sqlx::query(
                "SELECT datname FROM pg_database WHERE datistemplate = false ORDER BY datname",
            )
            .fetch_all(p)
            .await
            .map_err(|e| e.to_string())?;
            let dbs: Vec<String> = rows.iter().map(|r| r.get::<String, _>(0)).collect();
            Ok(dbs)
        }
        DbPool::Sqlite(_) => {
            // SQLite has a single database per file
            Ok(vec!["main".to_string()])
        }
        DbPool::Redis(client) => {
            // Redis doesn't have named databases; return db indices
            let mut conn = client
                .get_multiplexed_tokio_connection()
                .await
                .map_err(|e| e.to_string())?;
            // Try to get database count from CONFIG
            let db_count: i64 = redis::cmd("CONFIG")
                .arg("GET")
                .arg("databases")
                .query_async::<Vec<String>>(&mut conn)
                .await
                .ok()
                .and_then(|v| v.get(1).and_then(|s| s.parse().ok()))
                .unwrap_or(16);
            Ok((0..db_count).map(|i| format!("db{}", i)).collect())
        }
    }
}

#[tauri::command]
async fn db_list_tables(
    state: tauri::State<'_, AppState>,
    id: String,
    database: String,
) -> Result<Vec<TableInfo>, String> {
    let conns = state.connections.lock().await;
    let pool = conns.get(&id).ok_or("Connection not found")?;

    match pool {
        DbPool::MySql(p) => {
            let sql = format!(
                "SELECT TABLE_NAME, TABLE_TYPE, TABLE_ROWS, \
                 ROUND((DATA_LENGTH + INDEX_LENGTH) / 1024.0, 1), \
                 ENGINE, DATE_FORMAT(CREATE_TIME, '%Y-%m-%dT%H:%i:%s'), \
                 DATE_FORMAT(UPDATE_TIME, '%Y-%m-%dT%H:%i:%s'), \
                 TABLE_COLLATION, TABLE_COMMENT \
                 FROM information_schema.TABLES WHERE TABLE_SCHEMA = '{}' \
                 ORDER BY TABLE_TYPE, TABLE_NAME",
                database
            );
            let rows = sqlx::query(&sql).fetch_all(p).await.map_err(|e| e.to_string())?;
            let tables = rows
                .iter()
                .map(|r| TableInfo {
                    name: r.try_get::<String, _>(0).unwrap_or_default(),
                    table_type: normalize_table_type(
                        &r.try_get::<Option<String>, _>(1).unwrap_or_default().unwrap_or_default(),
                    ),
                    rows: r.try_get::<Option<i64>, _>(2).unwrap_or_default(),
                    size: r
                        .try_get::<Option<f64>, _>(3)
                        .unwrap_or_default()
                        .map(|v| format!("{:.1} KB", v)),
                    engine: r.try_get::<Option<String>, _>(4).unwrap_or_default(),
                    created_at: r.try_get::<Option<String>, _>(5).unwrap_or_default(),
                    updated_at: r.try_get::<Option<String>, _>(6).unwrap_or_default(),
                    collation: r.try_get::<Option<String>, _>(7).unwrap_or_default(),
                    comment: r.try_get::<Option<String>, _>(8).unwrap_or_default(),
                })
                .collect();
            Ok(tables)
        }
        DbPool::Postgres(p) => {
            // Switch to target database if needed
            let sql = "SELECT t.table_name, t.table_type, \
                       s.n_live_tup, \
                       pg_size_pretty(pg_total_relation_size(quote_ident(t.table_name)::regclass)), \
                       NULL::text, NULL::text, NULL::text, \
                       obj_description(c.oid, 'pg_class') \
                       FROM information_schema.tables t \
                       LEFT JOIN pg_stat_user_tables s ON s.relname = t.table_name \
                       LEFT JOIN pg_class c ON c.relname = t.table_name \
                         AND c.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public') \
                       WHERE t.table_schema = 'public' \
                       ORDER BY t.table_type, t.table_name";
            let rows = sqlx::query(sql).fetch_all(p).await.map_err(|e| e.to_string())?;
            let tables = rows
                .iter()
                .map(|r| TableInfo {
                    name: r.try_get::<String, _>(0).unwrap_or_default(),
                    table_type: normalize_table_type(
                        &r.try_get::<Option<String>, _>(1).unwrap_or_default().unwrap_or_default(),
                    ),
                    rows: r.try_get::<Option<i64>, _>(2).unwrap_or_default(),
                    size: r.try_get::<Option<String>, _>(3).unwrap_or_default(),
                    engine: Some("PostgreSQL".to_string()),
                    created_at: None,
                    updated_at: None,
                    collation: None,
                    comment: r.try_get::<Option<String>, _>(7).unwrap_or_default(),
                })
                .collect();
            Ok(tables)
        }
        DbPool::Sqlite(p) => {
            let rows = sqlx::query(
                "SELECT name, type, NULL, NULL, NULL FROM sqlite_master \
                 WHERE type IN ('table', 'view') ORDER BY type, name",
            )
            .fetch_all(p)
            .await
            .map_err(|e| e.to_string())?;
            let tables = rows
                .iter()
                .map(|r| TableInfo {
                    name: r.try_get::<String, _>(0).unwrap_or_default(),
                    table_type: normalize_table_type(
                        &r.try_get::<String, _>(1).unwrap_or_default(),
                    ),
                    rows: None,
                    size: None,
                    engine: Some("SQLite".to_string()),
                    created_at: None,
                    updated_at: None,
                    collation: None,
                    comment: None,
                })
                .collect();
            Ok(tables)
        }
        DbPool::Redis(_) => Ok(vec![]),
    }
}

fn normalize_table_type(t: &str) -> String {
    match t.to_uppercase().as_str() {
        "BASE TABLE" | "TABLE" => "TABLE".to_string(),
        "VIEW" => "VIEW".to_string(),
        _ => t.to_uppercase(),
    }
}

#[tauri::command]
async fn db_query(
    state: tauri::State<'_, AppState>,
    id: String,
    sql: String,
    _database: Option<String>,
) -> Result<QueryResult, String> {
    let conns = state.connections.lock().await;
    let pool = conns.get(&id).ok_or("Connection not found")?;
    let start = Instant::now();

    match pool {
        DbPool::MySql(p) => {
            // If a database context is provided, prefix it via USE-like approach
            // Actually, just execute the query as-is
            let result = sqlx::query(&sql).fetch_all(p).await;
            let elapsed = start.elapsed().as_millis() as u64;

            match result {
                Ok(rows) => {
                    if rows.is_empty() {
                        return Ok(QueryResult {
                            columns: vec![],
                            rows: vec![],
                            rows_affected: None,
                            execution_time_ms: elapsed,
                        });
                    }
                    let columns: Vec<String> =
                        rows[0].columns().iter().map(|c| c.name().to_string()).collect();
                    let data_rows: Vec<Vec<Option<String>>> = rows
                        .iter()
                        .map(|r| (0..columns.len()).map(|i| mysql_col_to_string(r, i)).collect())
                        .collect();
                    Ok(QueryResult {
                        columns,
                        rows: data_rows,
                        rows_affected: None,
                        execution_time_ms: elapsed,
                    })
                }
                Err(e) => {
                    // Try as an execute (INSERT/UPDATE/DELETE)
                    let elapsed2 = start.elapsed().as_millis() as u64;
                    match sqlx::query(&sql).execute(p).await {
                        Ok(res) => Ok(QueryResult {
                            columns: vec![],
                            rows: vec![],
                            rows_affected: Some(res.rows_affected()),
                            execution_time_ms: elapsed2,
                        }),
                        Err(_) => Err(e.to_string()),
                    }
                }
            }
        }
        DbPool::Postgres(p) => {
            let result = sqlx::query(&sql).fetch_all(p).await;
            let elapsed = start.elapsed().as_millis() as u64;

            match result {
                Ok(rows) => {
                    if rows.is_empty() {
                        return Ok(QueryResult {
                            columns: vec![],
                            rows: vec![],
                            rows_affected: None,
                            execution_time_ms: elapsed,
                        });
                    }
                    let columns: Vec<String> =
                        rows[0].columns().iter().map(|c| c.name().to_string()).collect();
                    let data_rows: Vec<Vec<Option<String>>> = rows
                        .iter()
                        .map(|r| (0..columns.len()).map(|i| pg_col_to_string(r, i)).collect())
                        .collect();
                    Ok(QueryResult {
                        columns,
                        rows: data_rows,
                        rows_affected: None,
                        execution_time_ms: elapsed,
                    })
                }
                Err(e) => {
                    let elapsed2 = start.elapsed().as_millis() as u64;
                    match sqlx::query(&sql).execute(p).await {
                        Ok(res) => Ok(QueryResult {
                            columns: vec![],
                            rows: vec![],
                            rows_affected: Some(res.rows_affected()),
                            execution_time_ms: elapsed2,
                        }),
                        Err(_) => Err(e.to_string()),
                    }
                }
            }
        }
        DbPool::Sqlite(p) => {
            let result = sqlx::query(&sql).fetch_all(p).await;
            let elapsed = start.elapsed().as_millis() as u64;

            match result {
                Ok(rows) => {
                    if rows.is_empty() {
                        return Ok(QueryResult {
                            columns: vec![],
                            rows: vec![],
                            rows_affected: None,
                            execution_time_ms: elapsed,
                        });
                    }
                    let columns: Vec<String> =
                        rows[0].columns().iter().map(|c| c.name().to_string()).collect();
                    let data_rows: Vec<Vec<Option<String>>> = rows
                        .iter()
                        .map(|r| {
                            (0..columns.len()).map(|i| sqlite_col_to_string(r, i)).collect()
                        })
                        .collect();
                    Ok(QueryResult {
                        columns,
                        rows: data_rows,
                        rows_affected: None,
                        execution_time_ms: elapsed,
                    })
                }
                Err(e) => {
                    let elapsed2 = start.elapsed().as_millis() as u64;
                    match sqlx::query(&sql).execute(p).await {
                        Ok(res) => Ok(QueryResult {
                            columns: vec![],
                            rows: vec![],
                            rows_affected: Some(res.rows_affected()),
                            execution_time_ms: elapsed2,
                        }),
                        Err(_) => Err(e.to_string()),
                    }
                }
            }
        }
        DbPool::Redis(_) => Err("Use redis_* commands for Redis connections".to_string()),
    }
}

#[tauri::command]
async fn redis_list_keys(
    state: tauri::State<'_, AppState>,
    id: String,
    pattern: String,
) -> Result<Vec<RedisKeyInfo>, String> {
    let conns = state.connections.lock().await;
    let pool = conns.get(&id).ok_or("Connection not found")?;

    match pool {
        DbPool::Redis(client) => {
            let mut conn = client
                .get_multiplexed_tokio_connection()
                .await
                .map_err(|e| e.to_string())?;
            let keys: Vec<String> = redis::cmd("KEYS")
                .arg(&pattern)
                .query_async(&mut conn)
                .await
                .map_err(|e| e.to_string())?;

            let mut result = Vec::new();
            for key in keys.iter().take(500) {
                let key_type: String = redis::cmd("TYPE")
                    .arg(key)
                    .query_async(&mut conn)
                    .await
                    .unwrap_or_else(|_| "unknown".to_string());
                let ttl: i64 = redis::cmd("TTL")
                    .arg(key)
                    .query_async(&mut conn)
                    .await
                    .unwrap_or(-1);
                result.push(RedisKeyInfo {
                    key: key.clone(),
                    key_type,
                    ttl,
                });
            }
            Ok(result)
        }
        _ => Err("Not a Redis connection".to_string()),
    }
}

#[tauri::command]
async fn redis_get_value(
    state: tauri::State<'_, AppState>,
    id: String,
    key: String,
) -> Result<String, String> {
    let conns = state.connections.lock().await;
    let pool = conns.get(&id).ok_or("Connection not found")?;

    match pool {
        DbPool::Redis(client) => {
            let mut conn = client
                .get_multiplexed_tokio_connection()
                .await
                .map_err(|e| e.to_string())?;

            let key_type: String = redis::cmd("TYPE")
                .arg(&key)
                .query_async(&mut conn)
                .await
                .map_err(|e| e.to_string())?;

            match key_type.as_str() {
                "string" => {
                    let v: String = redis::cmd("GET")
                        .arg(&key)
                        .query_async(&mut conn)
                        .await
                        .map_err(|e| e.to_string())?;
                    Ok(v)
                }
                "list" => {
                    let v: Vec<String> = redis::cmd("LRANGE")
                        .arg(&key)
                        .arg(0)
                        .arg(99)
                        .query_async(&mut conn)
                        .await
                        .map_err(|e| e.to_string())?;
                    Ok(v.join("\n"))
                }
                "hash" => {
                    let v: Vec<String> = redis::cmd("HGETALL")
                        .arg(&key)
                        .query_async(&mut conn)
                        .await
                        .map_err(|e| e.to_string())?;
                    Ok(v.chunks(2)
                        .map(|c| format!("{}: {}", c.get(0).unwrap_or(&String::new()), c.get(1).unwrap_or(&String::new())))
                        .collect::<Vec<_>>()
                        .join("\n"))
                }
                "set" => {
                    let v: Vec<String> = redis::cmd("SMEMBERS")
                        .arg(&key)
                        .query_async(&mut conn)
                        .await
                        .map_err(|e| e.to_string())?;
                    Ok(v.join("\n"))
                }
                "zset" => {
                    let v: Vec<String> = redis::cmd("ZRANGE")
                        .arg(&key)
                        .arg(0)
                        .arg(99)
                        .arg("WITHSCORES")
                        .query_async(&mut conn)
                        .await
                        .map_err(|e| e.to_string())?;
                    Ok(v.chunks(2)
                        .map(|c| format!("{} (score: {})", c.get(0).unwrap_or(&String::new()), c.get(1).unwrap_or(&String::new())))
                        .collect::<Vec<_>>()
                        .join("\n"))
                }
                _ => Ok(format!("Type: {}", key_type)),
            }
        }
        _ => Err("Not a Redis connection".to_string()),
    }
}

// ── App entry ──────────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .manage(AppState {
            connections: Mutex::new(HashMap::new()),
        })
        .invoke_handler(tauri::generate_handler![
            db_connect,
            db_disconnect,
            db_test_connection,
            db_list_databases,
            db_list_tables,
            db_query,
            redis_list_keys,
            redis_get_value,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

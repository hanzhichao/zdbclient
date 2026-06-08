export type DbType = "mysql" | "postgresql" | "mongodb" | "redis" | "sqlite";

export interface Connection {
  id: string;
  name: string;
  type: DbType;
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  filename: string;
  dbIndex: number;
}

export interface TableInfo {
  name: string;
  table_type: string;
  rows: number | null;
  size: string | null;
  engine: string | null;
  created_at: string | null;
  updated_at: string | null;
  collation: string | null;
  comment: string | null;
}

export interface ColumnInfo {
  name: string;
  data_type: string;
  nullable: boolean;
  default_value: string | null;
  key_type: string | null;
  extra: string | null;
}

export interface QueryResult {
  columns: string[];
  rows: (string | null)[][];
  rows_affected: number | null;
  execution_time_ms: number;
}

export interface RedisKeyInfo {
  key: string;
  key_type: string;
  ttl: number;
}

export type ContentView =
  | { type: "welcome" }
  | { type: "table-list"; connectionId: string; database: string }
  | { type: "table-data"; connectionId: string; database: string; table: string }
  | { type: "query-editor"; connectionId: string; database: string }
  | { type: "redis-browser"; connectionId: string };

export const DB_DEFAULTS: Record<DbType, { port: number; username: string }> = {
  mysql: { port: 3306, username: "root" },
  postgresql: { port: 5432, username: "postgres" },
  mongodb: { port: 27017, username: "" },
  redis: { port: 6379, username: "" },
  sqlite: { port: 0, username: "" },
};

export const DB_COLORS: Record<DbType, string> = {
  mysql: "#0071c5",
  postgresql: "#336791",
  mongodb: "#00a651",
  redis: "#dc382d",
  sqlite: "#003b57",
};

export const DB_LABELS: Record<DbType, string> = {
  mysql: "MySQL",
  postgresql: "PostgreSQL",
  mongodb: "MongoDB",
  redis: "Redis",
  sqlite: "SQLite",
};

"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { nanoid } from "../lib/nanoid";
import type { Connection, DbType } from "../lib/types";
import { DB_DEFAULTS } from "../lib/types";

interface ConnectionsStore {
  connections: Connection[];
  add: (conn: Omit<Connection, "id">) => string;
  update: (id: string, conn: Partial<Omit<Connection, "id">>) => void;
  remove: (id: string) => void;
  getById: (id: string) => Connection | undefined;
}

export function makeDefaultConnection(type: DbType): Omit<Connection, "id"> {
  const defaults = DB_DEFAULTS[type];
  return {
    name: `New ${type.charAt(0).toUpperCase() + type.slice(1)} Connection`,
    type,
    host: "localhost",
    port: defaults.port,
    username: defaults.username,
    password: "",
    database: "",
    filename: "",
    dbIndex: 0,
  };
}

export const useConnectionsStore = create<ConnectionsStore>()(
  persist(
    (set, get) => ({
      connections: [],
      add: (conn) => {
        const id = nanoid();
        set((s) => ({ connections: [...s.connections, { ...conn, id }] }));
        return id;
      },
      update: (id, conn) =>
        set((s) => ({
          connections: s.connections.map((c) => (c.id === id ? { ...c, ...conn } : c)),
        })),
      remove: (id) =>
        set((s) => ({ connections: s.connections.filter((c) => c.id !== id) })),
      getById: (id) => get().connections.find((c) => c.id === id),
    }),
    { name: "zdbclient-connections" },
  ),
);

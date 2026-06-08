"use client";
import { create } from "zustand";
import type { ContentView, TableInfo } from "../lib/types";

interface SessionStore {
  connectedIds: Set<string>;
  connectingIds: Set<string>;
  expandedConnections: Set<string>;
  expandedDatabases: Set<string>;
  databases: Map<string, string[]>;
  tables: Map<string, TableInfo[]>;
  loadingDatabases: Set<string>;
  loadingTables: Set<string>;
  currentView: ContentView;

  setConnected: (id: string, connected: boolean) => void;
  setConnecting: (id: string, loading: boolean) => void;
  toggleExpandConnection: (id: string) => void;
  toggleExpandDatabase: (connectionId: string, database: string) => void;
  setDatabases: (connectionId: string, dbs: string[]) => void;
  setTables: (connectionId: string, database: string, tables: TableInfo[]) => void;
  setLoadingDatabases: (connectionId: string, loading: boolean) => void;
  setLoadingTables: (key: string, loading: boolean) => void;
  setCurrentView: (view: ContentView) => void;
  removeConnection: (id: string) => void;
}

export const useSessionStore = create<SessionStore>()((set) => ({
  connectedIds: new Set(),
  connectingIds: new Set(),
  expandedConnections: new Set(),
  expandedDatabases: new Set(),
  databases: new Map(),
  tables: new Map(),
  loadingDatabases: new Set(),
  loadingTables: new Set(),
  currentView: { type: "welcome" },

  setConnected: (id, connected) =>
    set((s) => {
      const connectedIds = new Set(s.connectedIds);
      connected ? connectedIds.add(id) : connectedIds.delete(id);
      return { connectedIds };
    }),

  setConnecting: (id, loading) =>
    set((s) => {
      const connectingIds = new Set(s.connectingIds);
      loading ? connectingIds.add(id) : connectingIds.delete(id);
      return { connectingIds };
    }),

  toggleExpandConnection: (id) =>
    set((s) => {
      const expandedConnections = new Set(s.expandedConnections);
      expandedConnections.has(id)
        ? expandedConnections.delete(id)
        : expandedConnections.add(id);
      return { expandedConnections };
    }),

  toggleExpandDatabase: (connectionId, database) =>
    set((s) => {
      const key = `${connectionId}:${database}`;
      const expandedDatabases = new Set(s.expandedDatabases);
      expandedDatabases.has(key)
        ? expandedDatabases.delete(key)
        : expandedDatabases.add(key);
      return { expandedDatabases };
    }),

  setDatabases: (connectionId, dbs) =>
    set((s) => {
      const databases = new Map(s.databases);
      databases.set(connectionId, dbs);
      return { databases };
    }),

  setTables: (connectionId, database, tables) =>
    set((s) => {
      const map = new Map(s.tables);
      map.set(`${connectionId}:${database}`, tables);
      return { tables: map };
    }),

  setLoadingDatabases: (connectionId, loading) =>
    set((s) => {
      const loadingDatabases = new Set(s.loadingDatabases);
      loading
        ? loadingDatabases.add(connectionId)
        : loadingDatabases.delete(connectionId);
      return { loadingDatabases };
    }),

  setLoadingTables: (key, loading) =>
    set((s) => {
      const loadingTables = new Set(s.loadingTables);
      loading ? loadingTables.add(key) : loadingTables.delete(key);
      return { loadingTables };
    }),

  setCurrentView: (view) => set({ currentView: view }),

  removeConnection: (id) =>
    set((s) => {
      const connectedIds = new Set(s.connectedIds);
      const expandedConnections = new Set(s.expandedConnections);
      const databases = new Map(s.databases);
      connectedIds.delete(id);
      expandedConnections.delete(id);
      databases.delete(id);
      return { connectedIds, expandedConnections, databases };
    }),
}));

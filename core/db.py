import sqlite3
import json
from typing import Dict, Any

DB_PATH = 'collections.db'

def _get_db_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = _get_db_conn()
    try:
        # Collections table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS collections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                requests TEXT NOT NULL,
                parent_id INTEGER DEFAULT NULL,
                FOREIGN KEY(parent_id) REFERENCES collections(id)
            )
        ''')
        # Migration: add parent_id
        try:
            conn.execute('ALTER TABLE collections ADD COLUMN parent_id INTEGER DEFAULT NULL')
            conn.commit()
        except Exception:
            pass
            
        # Environments table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS environments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                variables TEXT NOT NULL,
                is_active INTEGER DEFAULT 0
            )
        ''')
        # History table
        conn.execute('''
            CREATE TABLE IF NOT EXISTS history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                method TEXT,
                url TEXT,
                request_data TEXT,
                response_data TEXT,
                status_code INTEGER,
                elapsed_ms REAL
            )
        ''')
        conn.commit()
    finally:
        conn.close()

def _row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    for key in ['requests', 'variables', 'request_data', 'response_data']:
        if key in d:
            try:
                d[key] = json.loads(d[key])
            except:
                pass
    return d

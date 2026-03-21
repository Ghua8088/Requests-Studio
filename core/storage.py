import json
from core.db import _get_db_conn, _row_to_dict, init_db

def get_collections():
    init_db()
    conn = _get_db_conn()
    try:
        cur = conn.execute('SELECT * FROM collections ORDER BY name')
        return [_row_to_dict(r) for r in cur.fetchall()]
    finally: conn.close()

def save_collection(collection: dict):
    conn = _get_db_conn()
    try:
        data = (collection['name'], json.dumps(collection.get('requests', [])), collection.get('parent_id'))
        if collection.get('id'):
            conn.execute('UPDATE collections SET name=?, requests=?, parent_id=? WHERE id=?', data + (collection['id'],))
            res = collection
        else:
            cur = conn.execute('INSERT INTO collections (name, requests, parent_id) VALUES (?, ?, ?)', data)
            res = {**collection, 'id': cur.lastrowid}
        conn.commit()
        return res
    finally: conn.close()

def delete_collection(collection_id: int):
    conn = _get_db_conn()
    try:
        conn.execute('DELETE FROM collections WHERE id = ?', (collection_id,))
        conn.commit()
        return True
    finally: conn.close()

def get_environments():
    conn = _get_db_conn()
    try:
        cur = conn.execute('SELECT * FROM environments')
        return [_row_to_dict(r) for r in cur.fetchall()]
    finally: conn.close()

def save_environment(env: dict):
    conn = _get_db_conn()
    try:
        data = (env['name'], json.dumps(env.get('variables', {})), env.get('is_active', 0))
        if env.get('id'):
            conn.execute('UPDATE environments SET name=?, variables=?, is_active=? WHERE id=?', data + (env['id'],))
            res = env
        else:
            cur = conn.execute('INSERT INTO environments (name, variables, is_active) VALUES (?, ?, ?)', data)
            res = {**env, 'id': cur.lastrowid}
        conn.commit()
        return res
    finally: conn.close()

def delete_environment(env_id: int):
    conn = _get_db_conn()
    try:
        conn.execute('DELETE FROM environments WHERE id = ?', (env_id,))
        conn.commit()
        return True
    finally: conn.close()

def get_history(limit: int = 50):
    conn = _get_db_conn()
    try:
        cur = conn.execute('SELECT * FROM history ORDER BY timestamp DESC LIMIT ?', (limit,))
        return [_row_to_dict(r) for r in cur.fetchall()]
    finally: conn.close()

def add_history(item: dict):
    conn = _get_db_conn()
    try:
        # Check if exists
        cur = conn.execute('SELECT id FROM history WHERE method = ? AND url = ?', (item['method'], item['url']))
        existing = cur.fetchone()
        
        if existing:
            conn.execute('''
                UPDATE history 
                SET timestamp = CURRENT_TIMESTAMP, request_data = ?, response_data = ?, status_code = ?, elapsed_ms = ?
                WHERE id = ?
            ''', (json.dumps(item.get('request_data')), json.dumps(item.get('response_data')), 
                  item.get('status_code'), item.get('elapsed_ms'), existing['id']))
        else:
            conn.execute('''
                INSERT INTO history (method, url, request_data, response_data, status_code, elapsed_ms)
                VALUES (?, ?, ?, ?, ?, ?)
            ''', (item['method'], item['url'], json.dumps(item.get('request_data')), 
                  json.dumps(item.get('response_data')), item.get('status_code'), item.get('elapsed_ms')))
        conn.commit()
        return True
    finally: conn.close()

def clear_history():
    conn = _get_db_conn()
    try:
        conn.execute('DELETE FROM history')
        conn.commit()
        return True
    finally: conn.close()

def delete_history_item(history_id: int):
    conn = _get_db_conn()
    try:
        conn.execute('DELETE FROM history WHERE id = ?', (history_id,))
        conn.commit()
        return True
    finally: conn.close()

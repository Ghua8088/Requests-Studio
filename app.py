from pytron import App
import time ,requests,json
import sqlite3
from typing import List, Dict, Any
import logging
from requests import Session, Request, PreparedRequest, Response
from requests.exceptions import RequestException, Timeout, ConnectionError, TooManyRedirects, HTTPError
# Create a global App instance so other modules can import and register
app = App()

# --- Simple SQLite storage for collections ---
DB_PATH = 'collections.db'

def _get_db_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = _get_db_conn()
    try:
        conn.execute('''
            CREATE TABLE IF NOT EXISTS collections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                requests TEXT NOT NULL
            )
        ''')
        conn.commit()
    finally:
        conn.close()

# configure wrapper logger
logger = logging.getLogger('requests_wrapper')
if not logger.handlers:
    fh = logging.FileHandler('requests_wrapper.log')
    fh.setFormatter(logging.Formatter('%(asctime)s %(levelname)s %(message)s'))
    logger.addHandler(fh)
logger.setLevel(logging.INFO)

def _row_to_collection(row: sqlite3.Row) -> Dict[str, Any]:
    try:
        requests_list = json.loads(row['requests'])
    except Exception:
        requests_list = []
    return {'id': row['id'], 'name': row['name'], 'requests': requests_list}

def get_collections():
    init_db()
    conn = _get_db_conn()
    try:
        cur = conn.execute('SELECT id, name, requests FROM collections ORDER BY id')
        rows = cur.fetchall()
        return [_row_to_collection(r) for r in rows]
    finally:
        conn.close()

def add_collection(name: str):
    init_db()
    conn = _get_db_conn()
    try:
        cur = conn.execute('INSERT INTO collections (name, requests) VALUES (?, ?)', (name, json.dumps([])))
        conn.commit()
        new_id = cur.lastrowid
        return {'id': new_id, 'name': name, 'requests': []}
    finally:
        conn.close()

def add_request_to_collection(collection_id: int, req: dict):
    init_db()
    conn = _get_db_conn()
    try:
        cur = conn.execute('SELECT requests FROM collections WHERE id = ?', (collection_id,))
        row = cur.fetchone()
        if not row:
            return {'ok': False, 'error': 'Collection not found'}
        try:
            requests_list = json.loads(row['requests'])
        except Exception:
            requests_list = []
        requests_list.append(req)
        conn.execute('UPDATE collections SET requests = ? WHERE id = ?', (json.dumps(requests_list), collection_id))
        conn.commit()
        return {'ok': True}
    finally:
        conn.close()


# --- Advanced requests wrapper using Session/PreparedRequest ---
class RequestsWrapper:
    """A small wrapper around requests.Session that prepares requests,
    supports simple retry on ConnectionError/Timeout, and normalizes responses.
    Uses: Session, Request, PreparedRequest, Response, ConnectionError, Timeout, HTTPError
    """
    def __init__(self):
        self.session = Session()

    def prepare(self, method: str, url: str, headers: dict = None, data: str = None, params: dict = None) -> PreparedRequest:
        req = Request(method=method.upper(), url=url, headers=headers or {}, data=data or None, params=params or None)
        return self.session.prepare_request(req)

    def send(self, prepared: PreparedRequest, timeout: float = 30.0, allow_redirects: bool = True, max_retries: int = 1, raise_for_status: bool = False) -> Response:
        attempt = 0
        last_exc = None
        while True:
            try:
                resp = self.session.send(prepared, timeout=timeout, allow_redirects=allow_redirects)
                # raise_for_status to surface 4xx/5xx as HTTPError if desired
                # log redirects if any
                if getattr(resp, 'history', None):
                    logger.info(f"Request to {prepared.url} had {len(resp.history)} redirects")
                if raise_for_status:
                    resp.raise_for_status()
                return resp
            except (ConnectionError, Timeout) as e:
                last_exc = e
                attempt += 1
                logger.info(f"Retry {attempt}/{max_retries} for {prepared.method} {prepared.url}: {e}")
                if attempt > max_retries:
                    logger.error(f"Max retries exceeded for {prepared.method} {prepared.url}")
                    raise
                time.sleep(0.2 * attempt)
            except TooManyRedirects:
                logger.warning(f"Too many redirects for {prepared.url}")
                raise
            except RequestException:
                # Other request exception, bubble up
                raise


# single shared wrapper instance
_requests_wrapper = RequestsWrapper()


def send_request_advanced(method: str = 'GET', url: str = '', headers: str = '', body: str = '', params: str = '', timeout: float = 30.0, allow_redirects: bool = True, max_retries: int = 1, raise_for_status: bool = False):
    """Advanced send using PreparedRequest and Session with retries.
    Returns a serializable dict similar to `send_request` above but with better error handling.
    """
    if not url:
        return {'ok': False, 'error': 'Missing URL'}

    # parse headers/params like send_request
    h = _parse_headers(headers)
    p = _parse_params(params)

    try:
        prepared = _requests_wrapper.prepare(method, url, headers=h, data=body, params=p)
        resp = _requests_wrapper.send(prepared, timeout=timeout, allow_redirects=allow_redirects, max_retries=max_retries, raise_for_status=raise_for_status)
    except (ConnectionError, Timeout) as e:
        return {'ok': False, 'error': 'Connection/Timeout error: ' + str(e)}
    except TooManyRedirects as e:
        return {'ok': False, 'error': 'Too many redirects: ' + str(e)}
    except RequestException as e:
        return {'ok': False, 'error': 'Request failed: ' + str(e)}

    # Try decode JSON body
    json_body = None
    try:
        json_body = resp.json()
    except Exception:
        pass

    return {
        'ok': True,
        'status_code': getattr(resp, 'status_code', None),
        'reason': getattr(resp, 'reason', None),
        'headers': dict(getattr(resp, 'headers', {}) or {}),
        'text': getattr(resp, 'text', None),
        'json': json_body,
        'elapsed': getattr(resp, 'elapsed', None),
    }

def _parse_headers(raw: str):
    raw = (raw or '').strip()
    if not raw:
        return {}
    # Try JSON first
    try:
        return json.loads(raw)
    except Exception:
        pass
    headers = {}
    for line in raw.splitlines():
        if not line.strip():
            continue
        if ':' in line:
            k, v = line.split(':', 1)
            headers[k.strip()] = v.strip()
    return headers
def _parse_params(raw: str):
    raw = (raw or '').strip()
    if not raw:
        return None
    # Accept JSON array of {key, value} objects
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            params = {}
            for item in parsed:
                if not item:
                    continue
                k = item.get('key') if isinstance(item, dict) else None
                v = item.get('value') if isinstance(item, dict) else None
                if k:
                    params[k] = '' if v is None else v
            return params
    except Exception:
        pass
    # Try querystring e.g. a=1&b=2
    try:
        from urllib.parse import parse_qsl
        items = parse_qsl(raw)
        return dict(items)
    except Exception:
        return None
def send_request(method: str = 'GET', url: str = '', headers: str = '', body: str = '', params: str = ''):
    """Send an HTTP request using `requests` and return a simple serializable result.

    Parameters are passed as simple strings from the frontend.
    """
    if not url:
        return {'ok': False, 'error': 'Missing URL'}

    h = _parse_headers(headers)
    p = _parse_params(params)
    try:
        start = time.time()
        resp = requests.request(method.upper(), url, headers=h, data=body, params=p, timeout=30)
        elapsed = time.time() - start
    except Exception as e:
        return {'ok': False, 'error': str(e)}

    # Try decode JSON body
    json_body = None
    try:
        json_body = resp.json()
    except Exception:
        pass

    return {
        'ok': True,
        'status_code': resp.status_code,
        'reason': resp.reason,
        'headers': dict(resp.headers),
        'text': resp.text,
        'json': json_body,
        'elapsed': elapsed,
    }

def main():
    window = app.create_window()
    app.expose(send_request)
    # Expose collection APIs to frontend
    app.expose(get_collections)
    app.expose(add_collection)
    app.expose(add_request_to_collection)
    # Expose advanced request wrapper
    app.expose(send_request_advanced)
    # Ensure DB exists
    init_db()
    app.run()

if __name__ == '__main__':
    main()

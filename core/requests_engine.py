import time
import json
import logging
import requests
import concurrent.futures
import statistics
from requests import Session, Request, PreparedRequest, Response
from requests.exceptions import RequestException, Timeout, ConnectionError, TooManyRedirects
from core.utils import _parse_headers, _parse_params
from core.health import _analyze_health

logger = logging.getLogger('requests_wrapper')

class RequestsWrapper:
    def __init__(self):
        self.session = Session()
        self.session.trust_env = False # Force explicit proxy usage

    def prepare(self, method: str, url: str, headers: dict = None, data: str = None, params: dict = None) -> PreparedRequest:
        req = Request(method=method.upper(), url=url, headers=headers or {}, data=data or None, params=params or None)
        return self.session.prepare_request(req)

    def send(self, prepared: PreparedRequest, timeout: float = 30.0, allow_redirects: bool = True, max_retries: int = 1, raise_for_status: bool = False) -> Response:
        attempt = 0
        while True:
            try:
                resp = self.session.send(prepared, timeout=timeout, allow_redirects=allow_redirects)
                if getattr(resp, 'history', None):
                    logger.info(f"Request to {prepared.url} had {len(resp.history)} redirects")
                if raise_for_status:
                    resp.raise_for_status()
                return resp
            except (ConnectionError, Timeout) as e:
                attempt += 1
                if attempt > max_retries: raise
                time.sleep(0.2 * attempt)
            except TooManyRedirects: raise
            except RequestException: raise

_requests_wrapper = RequestsWrapper()

def send_request(method: str = 'GET', url: str = '', headers: str = '', body: str = '', params: str = ''):
    if not url: return {'ok': False, 'error': 'Missing URL'}
    h = _parse_headers(headers)
    p = _parse_params(params)
    try:
        start = time.time()
        resp = requests.request(method.upper(), url, headers=h, data=body, params=p, timeout=30)
        elapsed = time.time() - start
        return {
            'ok': True, 'status_code': resp.status_code, 'reason': resp.reason,
            'headers': dict(resp.headers), 'text': resp.text,
            'json': resp.json() if 'application/json' in resp.headers.get('Content-Type','') else None,
            'elapsed': elapsed
        }
    except Exception as e:
        return {'ok': False, 'error': str(e)}

def send_request_advanced(method: str, url: str, headers: str, body: str, params: str, 
                           timeout: float = 30.0, allow_redirects: bool = True, 
                           max_retries: int = 0, raise_for_status: bool = False,
                           is_proxy_active=False):
    if not url: return {'ok': False, 'error': 'Missing URL'}

    h = _parse_headers(headers)
    p = _parse_params(params)

    try:
        proxies = None
        verify = True
        if is_proxy_active:
            logger.info(f"PROXY ACTIVE: Routing request through 127.0.0.1:8080")
            proxies = { "http": "http://127.0.0.1:8080", "https": "http://127.0.0.1:8080" }
            verify = False
            import os
            os.environ['no_proxy'] = ''
            if 'localhost' in url:
                url = url.replace('localhost', '127.0.0.1')
                logger.debug(f"Remapped URL: {url}")

        prepared = _requests_wrapper.prepare(method, url, headers=h, data=body, params=p)
        
        old_proxies = _requests_wrapper.session.proxies
        old_verify = _requests_wrapper.session.verify
        _requests_wrapper.session.proxies = proxies or {}
        _requests_wrapper.session.verify = verify
        try:
            resp = _requests_wrapper.send(prepared, timeout=timeout, allow_redirects=allow_redirects, 
                                        max_retries=max_retries, raise_for_status=raise_for_status)
        finally:
            _requests_wrapper.session.proxies = old_proxies
            _requests_wrapper.session.verify = old_verify

    except Exception as e:
        return {'ok': False, 'status_code': 500, 'error': str(e)}

    json_body = None
    try: json_body = resp.json()
    except: pass

    header_size = sum(len(k) + len(v) for k, v in resp.headers.items())
    body_size = len(resp.content) if resp.content else 0

    return {
        'ok': True,
        'status_code': resp.status_code,
        'reason': resp.reason,
        'headers': dict(resp.headers),
        'text': resp.text,
        'json': json_body,
        'elapsed': resp.elapsed.total_seconds(),
        'size_breakdown': {
            'headers': header_size,
            'body': body_size,
            'total': header_size + body_size
        },
        'health': _analyze_health(resp)
    }

def run_load_test(method: str, url: str, headers: str, body: str, params: str, count: int = 10, concurrency: int = 5):
    count = min(max(1, count), 1000)
    concurrency = min(max(1, concurrency), 50)
    
    # Global Localhost fix
    if 'localhost' in url:
        url = url.replace('localhost', '127.0.0.1')
        
    h = _parse_headers(headers)
    p = _parse_params(params)
    results = []
    
    def one_req():
        start = time.time()
        try:
            resp = requests.request(method.upper(), url, headers=h, data=body, params=p, timeout=10)
            return {'status': resp.status_code, 'elapsed': time.time() - start, 'ok': 200 <= resp.status_code < 300}
        except Exception as e:
            return {'status': 'ERR', 'elapsed': time.time() - start, 'ok': False, 'error': str(e)}

    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as executor:
        futures = [executor.submit(one_req) for _ in range(count)]
        for f in concurrent.futures.as_completed(futures):
            results.append(f.result())
            
    times = [r['elapsed'] for r in results if isinstance(r['status'], int) and r['status'] > 0]
    oks = [r for r in results if r['ok']]
    
    p95 = 0
    if len(times) >= 20:
        p95 = statistics.quantiles(times, n=20)[18]
    elif times:
        p95 = sorted(times)[int(len(times) * 0.95)]
    
    return {
        'total': count, 'success': len(oks), 'failed': count - len(oks),
        'avg_ms': int(statistics.mean(times) * 1000) if times else 0,
        'p95_ms': int(p95 * 1000),
        'min_ms': int(min(times) * 1000) if times else 0,
        'max_ms': int(max(times) * 1000) if times else 0,
        'results': results[:50]
    }

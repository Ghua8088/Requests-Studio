import time
import threading
import logging
import asyncio
from typing import Any

logger = logging.getLogger('requests_wrapper')

try:
    from mitmproxy import http as mitm_http
    from mitmproxy.tools.dump import DumpMaster
    from mitmproxy.options import Options as MitmOptions
    HAS_MITMPROXY = True
except ImportError:
    HAS_MITMPROXY = False

_proxy_master = None

class InterceptorAddon:
    def __init__(self, app_instance):
        self.app = app_instance

    def request(self, flow: 'mitm_http.HTTPFlow'):
        url = flow.request.pretty_url
        logger.info(f"==> INTERCEPTOR TRIGGERED: {flow.request.method} {url}")
        try:
            captured_data = {
                'id': int(time.time() * 1000),
                'method': flow.request.method,
                'url': url,
                'headers': dict(flow.request.headers),
                'body': flow.request.get_text() or "",
                'time': time.strftime('%H:%M:%S'),
                'type': 'intercepted'
            }
            # Emit to frontend
            self.app.emit('request_captured', captured_data)
            logger.info(f"==> SUCCESS: Emitted captured request for {url}")
        except Exception as e:
            logger.error(f"==> ERROR in Interceptor: {e}")

def run_proxy_thread(port, app_instance):
    global _proxy_master
    
    # CRITICAL FOR WINDOWS: Mitmproxy needs a specific event loop policy
    import sys
    if sys.platform.startswith('win'):
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)

    async def start_mitm():
        global _proxy_master
        opts = MitmOptions(listen_host='127.0.0.1', listen_port=port)
        # Initialize inside the running loop
        master = DumpMaster(opts, with_termlog=False)
        master.addons.add(InterceptorAddon(app_instance))
        _proxy_master = master
        logger.info(f"==> Interceptor Engine Started on {port}")
        await master.run()

    try:
        loop.run_until_complete(start_mitm())
    except Exception as e:
        logger.error(f"Proxy run error: {e}")
    finally:
        loop.close()
        _proxy_master = None

def start_proxy(app_instance, port=8080):
    global _proxy_master
    if not HAS_MITMPROXY:
        return {"ok": False, "error": "mitmproxy not installed. Run 'pytron install mitmproxy'"}
    
    if _proxy_master:
        return {"ok": False, "error": "Proxy already running"}
    
    try:
        t = threading.Thread(target=run_proxy_thread, args=(port, app_instance), daemon=True)
        t.start()
        logger.info(f"Mitmproxy started on port {port}")
        return {"ok": True, "port": port}
    except Exception as e:
        return {"ok": False, "error": str(e)}

def stop_proxy():
    global _proxy_master
    if _proxy_master:
        _proxy_master.shutdown()
        _proxy_master = None
        logger.info("Proxy stopped")
    return {"ok": True}

def is_proxy_running():
    running = _proxy_master is not None
    logger.debug(f"DEBUG: is_proxy_running check -> {running}")
    return running

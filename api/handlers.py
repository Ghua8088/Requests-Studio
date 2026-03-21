import json
import logging
from core.storage import *
from core.utils import substitute_variables
from core.requests_engine import send_request_advanced, run_load_test, send_request as sr_base
from core.interceptor import start_proxy as sp_base, stop_proxy as stp_base, is_proxy_running
from core.server_studio import ServerStudio

logger = logging.getLogger('requests_wrapper')

def register_handlers(app):
    server_studio = ServerStudio(app)
    
    # Storage
    app.expose(get_collections)
    app.expose(save_collection)
    app.expose(delete_collection)
    app.expose(get_environments)
    app.expose(save_environment)
    app.expose(delete_environment)
    app.expose(get_history)
    app.expose(add_history)
    app.expose(clear_history)
    app.expose(delete_history_item)

    # Utilities
    app.expose(substitute_variables)
    
    # Request Engine
    def send_request_advanced_handler(*args, **kwargs):
        kwargs['is_proxy_active'] = is_proxy_running()
        return send_request_advanced(*args, **kwargs)
    
    app.expose(send_request_advanced_handler, name="send_request_advanced")
    app.expose(run_load_test)
    
    # Proxy
    def start_proxy_handler(port=8080):
        return sp_base(app, port)
    
    app.expose(start_proxy_handler, name="start_proxy")
    app.expose(stp_base, name="stop_proxy")

    # Server Studio
    app.expose(server_studio.start, name="start_server")
    app.expose(server_studio.stop, name="stop_server")
    app.expose(server_studio.update_routes, name="update_server_routes")
    app.expose(server_studio.is_running, name="is_server_running")

    # Script/gRPC (stubs for now or move logic)
    @app.expose
    def execute_script(script: str, context: dict):
        import requests # for exec context
        logs = []
        def custom_print(*args): logs.append(" ".join(map(str, args)))
        
        exec_globals = {
            'headers': context.get('headers', {}),
            'params': context.get('params', {}),
            'body': context.get('body', ''),
            'variables': context.get('variables', {}),
            'response': context.get('response', {}),
            'print': custom_print,
            'json': json,
            'requests': requests
        }
        try:
            exec(script, exec_globals)
            context.update({
                'headers': exec_globals['headers'],
                'params': exec_globals['params'],
                'body': exec_globals['body'],
                'variables': exec_globals['variables'],
                'logs': logs, 'success': True
            })
        except Exception as e:
            context.update({'error': str(e), 'logs': logs, 'success': False})
        return context

    @app.expose
    def send_grpc_request(url: str, method: str, data: str):
        try:
            from grpc_requests import Client
            if '://' in url: url = url.split('://')[1]
            client = Client.get_by_endpoint(url)
            payload = json.loads(data) if data else {}
            result = client.request(method, payload)
            return {'ok': True, 'status_code': 200, 'json': result, 'text': json.dumps(result, indent=2)}
        except Exception as e:
            return {'ok': False, 'error': str(e)}

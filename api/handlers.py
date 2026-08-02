import json
import logging
from core.storage import *
from core.utils import substitute_variables
from core.requests_engine import send_request_advanced, run_load_test, send_request as sr_base
from core.interceptor import start_proxy as sp_base, stop_proxy as stp_base, is_proxy_running
from core.server_studio import ServerStudio
from core.mcp_server import start_mcp_server, stop_mcp_server, get_mcp_status, get_mcp_config
from core.models import Collection, Environment, HistoryItem, RequestPayload, AdvancedRequestPayload, LoadTestPayload, ScriptPayload, GrpcPayload
from pydantic import validate_call, ValidationError
logger = logging.getLogger('requests_wrapper')

def register_handlers(app):
    server_studio = ServerStudio(app)
    
    # Register Models for Documentation
    app.register_model(RequestPayload)
    app.register_model(AdvancedRequestPayload)
    app.register_model(LoadTestPayload)
    app.register_model(Collection)
    app.register_model(Environment)
    app.register_model(HistoryItem)
    app.register_model(ScriptPayload)
    app.register_model(GrpcPayload)
    
    # Storage
    app.expose(validate_call(get_collections))
    app.expose(validate_call(save_collection))
    app.expose(validate_call(delete_collection))
    app.expose(validate_call(get_environments))
    app.expose(validate_call(save_environment))
    app.expose(validate_call(delete_environment))
    app.expose(validate_call(get_history))
    app.expose(validate_call(add_history))
    app.expose(validate_call(clear_history))
    app.expose(validate_call(delete_history_item))

    # Utilities
    app.expose(substitute_variables)
    app.expose(app.notify)
    # Request Engine
    @app.expose(name="send_request")
    def send_request_handler(method="GET", url="", headers="", body="", params=""):
        try:
            payload = RequestPayload(method=method, url=url, headers=headers, body=body, params=params)
            return sr_base(payload)
        except ValidationError as e:
            return {'ok': False, 'error': f"Validation Error: {str(e)}"}

    @app.expose(name="send_request_advanced")
    def send_request_advanced_handler(method="GET", url="", headers="", body="", params="", 
                                       timeout=30.0, allow_redirects=True, max_retries=0, 
                                       raise_for_status=False):
        try:
            is_proxy_active = is_proxy_running()
            payload = AdvancedRequestPayload(
                method=method, url=url, headers=headers, body=body, params=params,
                timeout=timeout, allow_redirects=allow_redirects, 
                max_retries=max_retries, raise_for_status=raise_for_status,
                is_proxy_active=is_proxy_active
            )
            return send_request_advanced(payload)
        except ValidationError as e:
            return {'ok': False, 'error': f"Validation Error: {str(e)}"}
    
    @app.expose(name="run_load_test")
    def run_load_test_handler(method="GET", url="", headers="", body="", params="", count=10, concurrency=5):
        try:
            payload = LoadTestPayload(
                method=method, url=url, headers=headers, body=body, params=params,
                count=count, concurrency=concurrency
            )
            return run_load_test(payload)
        except ValidationError as e:
            return {'ok': False, 'error': f"Validation Error: {str(e)}"}
    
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

    # MCP Server
    @app.expose(name="start_mcp_server")
    def start_mcp_server_handler(port=8000):
        return start_mcp_server(port)

    @app.expose(name="stop_mcp_server")
    def stop_mcp_server_handler():
        return stop_mcp_server()

    @app.expose(name="get_mcp_status")
    def get_mcp_status_handler():
        return get_mcp_status()

    @app.expose(name="get_mcp_config")
    def get_mcp_config_handler():
        return get_mcp_config()

    # Script/gRPC (stubs for now or move logic)
    @app.expose
    def execute_script(script: str, context: dict):
        import requests # for exec context
        logs = []
        def custom_print(*args): logs.append(" ".join(map(str, args)))
        
        try:
            payload = ScriptPayload(script=script, context=context)
            s = payload.script
            c = payload.context

            exec_globals = {
                '__builtins__': {},
                'headers': c.get('headers', {}),
                'params': c.get('params', {}),
                'body': c.get('body', ''),
                'variables': c.get('variables', {}),
                'response': c.get('response', {}),
                'print': custom_print,
                'json': json,
                'requests': requests
            }
            exec(s, exec_globals)
            c.update({
                'headers': exec_globals['headers'],
                'params': exec_globals['params'],
                'body': exec_globals['body'],
                'variables': exec_globals['variables'],
                'logs': logs, 'success': True
            })
            return c
        except ValidationError as e:
            return {'error': f"Validation Error: {str(e)}", 'logs': logs, 'success': False}
        except Exception as e:
            return {'error': str(e), 'logs': logs, 'success': False}

    @app.expose
    def send_grpc_request(url: str, method: str, data: str = ""):
        try:
            payload = GrpcPayload(url=url, method=method, data=data)
            from grpc_requests import Client
            u = payload.url
            if '://' in u: u = u.split('://')[1]
            client = Client.get_by_endpoint(u)
            data_dict = json.loads(payload.data) if payload.data else {}
            result = client.request(payload.method, data_dict)
            return {'ok': True, 'status_code': 200, 'json': result, 'text': json.dumps(result, indent=2)}
        except ValidationError as e:
            return {'ok': False, 'error': f"Validation Error: {str(e)}"}
        except Exception as e:
            return {'ok': False, 'error': str(e)}

    @app.expose
    def read_json_file(file_path: str):
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                return {'ok': True, 'data': json.load(f)}
        except Exception as e:
            return {'ok': False, 'error': str(e)}

    @app.expose
    def write_json_file(file_path: str, data: dict):
        try:
            with open(file_path, 'w', encoding='utf-8') as f:
                json.dump(data, f, indent=2)
            return {'ok': True}
        except Exception as e:
            return {'ok': False, 'error': str(e)}

    @app.expose
    def write_text_file(file_path: str, content: str):
        try:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(content)
            return {'ok': True}
        except Exception as e:
            return {'ok': False, 'error': str(e)}


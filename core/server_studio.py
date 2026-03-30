import threading
import time
import json
import logging
from flask import Flask, request, jsonify, make_response
from werkzeug.serving import make_server

logger = logging.getLogger('requests_wrapper')

class ServerStudio:
    def __init__(self, app_instance):
        self.app_instance = app_instance
        self.flask_app = Flask("ServerStudio")
        self.server = None
        self.thread = None
        self.routes = [] # List of { id, path, method, status, body, headers, script }
        self.port = 5000
        self._setup_catch_all()

    def _setup_catch_all(self):
        @self.flask_app.route('/_studio/telemetry', methods=['POST'])
        def telemetry():
            data = request.json
            if data:
                data['time'] = time.strftime('%H:%M:%S')
                data['id'] = int(time.time() * 1000)
                data['type'] = 'sdk_hook'
                self.app_instance.emit('request_captured', data)
                return jsonify({"status": "received"}), 200
            return jsonify({"error": "invalid data"}), 400

        @self.flask_app.route('/', defaults={'path': ''}, methods=['GET', 'POST', 'PUT', 'DELETE', 'PATCH'])
        @self.flask_app.route('/<path:path>', methods=['GET', 'POST', 'PUT', 'DELETE', 'PATCH'])
        def catch_all(path):
            full_path = "/" + path
            method = request.method
            
            # Find matching route
            match = next((r for r in self.routes if r['path'] == full_path and r['method'] == method), None)
            # Try path-only match if no exact method match
            if not match:
                match = next((r for r in self.routes if r['path'] == full_path and r['method'] == 'ANY'), None)

            # Emit request log to frontend
            req_data = {
                'id': int(time.time() * 1000),
                'method': method,
                'path': full_path,
                'headers': dict(request.headers),
                'body': request.get_data(as_text=True),
                'args': dict(request.args),
                'time': time.strftime('%H:%M:%S'),
                'matched': match['id'] if match else None
            }
            self.app_instance.emit('request_captured', req_data)

            if not match:
                return jsonify({"error": "No route defined for this path in Server Studio", "path": full_path}), 404

            # Default response
            status = int(match.get('status', 200))
            body = match.get('body', '')
            headers = match.get('headers', {})
            
            # If script exists, execute it to modify response
            script = match.get('script')
            if script:
                ctx = {
                    '__builtins__': {},
                    'request': {
                        'method': method,
                        'path': full_path,
                        'headers': dict(request.headers),
                        'body': req_data['body'],
                        'args': req_data['args']
                    },
                    'response': {
                        'status': status,
                        'body': body,
                        'headers': headers
                    },
                    'json': json
                }
                try:
                    exec(script, ctx)
                    status = ctx['response']['status']
                    body = ctx['response']['body']
                    headers = ctx['response']['headers']
                except Exception as e:
                    logger.error(f"Server Studio Script Error: {e}")
                    body = json.dumps({"error": "Script Execution Failed", "details": str(e)})
                    status = 500

            resp = make_response(body, status)
            for k, v in headers.items():
                resp.headers[k] = v
            
            if isinstance(body, (dict, list)):
                resp.headers['Content-Type'] = 'application/json'
                
            return resp

    def start(self, port=5000, routes=None):
        if self.server:
            self.stop()
        
        self.port = port
        self.routes = routes or []
        
        try:
            self.server = make_server('127.0.0.1', self.port, self.flask_app, threaded=True)
            self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
            self.thread.start()
            logger.info(f"Server Studio started on port {self.port}")
            return {"ok": True, "port": self.port}
        except Exception as e:
            logger.error(f"Server Studio start error: {e}")
            return {"ok": False, "error": str(e)}

    def update_routes(self, routes):
        self.routes = routes
        return {"ok": True}

    def stop(self):
        if self.server:
            self.server.shutdown()
            self.server = None
            self.thread = None
            logger.info("Server Studio stopped")
        return {"ok": True}

    def is_running(self):
        return self.server is not None

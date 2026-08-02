import json
import logging
import threading
from http.server import HTTPServer, BaseHTTPRequestHandler
from core.storage import get_collections, get_history
from core.requests_engine import send_request_advanced
from core.models import AdvancedRequestPayload

logger = logging.getLogger('requests_wrapper')

_mcp_server_thread = None
_mcp_server_instance = None
_mcp_status = {
    "active": False,
    "port": 8000,
    "clients": 0,
    "last_tool_call": None
}

MCP_TOOLS = [
    {
        "name": "send_request",
        "description": "Send an HTTP request through Requests Studio engine",
        "inputSchema": {
            "type": "object",
            "properties": {
                "method": {"type": "string", "default": "GET"},
                "url": {"type": "string", "description": "Target URL"},
                "headers": {"type": "string", "description": "JSON string of headers"},
                "body": {"type": "string", "description": "Request body content"},
                "params": {"type": "string", "description": "URL query parameters JSON"}
            },
            "required": ["url"]
        }
    },
    {
        "name": "list_collections",
        "description": "Retrieve all saved API Collections in Requests Studio",
        "inputSchema": {
            "type": "object",
            "properties": {}
        }
    },
    {
        "name": "get_history",
        "description": "Retrieve recent HTTP request logs from Requests Studio history",
        "inputSchema": {
            "type": "object",
            "properties": {
                "limit": {"type": "integer", "default": 20}
            }
        }
    }
]

class MCPHTTPRequestHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass # Suppress default HTTP logging to avoid spam

    def _set_headers(self, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS, GET')
        self.end_headers()

    def do_OPTIONS(self):
        self._set_headers(200)

    def do_GET(self):
        if self.path == "/status" or self.path == "/":
            self._set_headers(200)
            res = {
                "server": "Requests Studio MCP Server",
                "status": "online",
                "tools": len(MCP_TOOLS),
                "mcpVersion": "1.0.0"
            }
            self.wfile.write(json.dumps(res).encode('utf-8'))
        else:
            self._set_headers(404)
            self.wfile.write(json.dumps({"error": "Not found"}).encode('utf-8'))

    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        post_data = self.rfile.read(content_length).decode('utf-8')
        
        try:
            req = json.loads(post_data)
        except Exception as e:
            self._set_headers(400)
            self.wfile.write(json.dumps({"jsonrpc": "2.0", "error": {"code": -32700, "message": "Parse error"}, "id": None}).encode('utf-8'))
            return

        method = req.get("method")
        msg_id = req.get("id")

        if method == "initialize":
            res = {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {"tools": {}},
                    "serverInfo": {
                        "name": "Requests Studio MCP Server",
                        "version": "1.0.0"
                    }
                }
            }
            self._set_headers(200)
            self.wfile.write(json.dumps(res).encode('utf-8'))
            return

        if method == "tools/list":
            res = {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {"tools": MCP_TOOLS}
            }
            self._set_headers(200)
            self.wfile.write(json.dumps(res).encode('utf-8'))
            return

        if method == "tools/call":
            params = req.get("params", {})
            tool_name = params.get("name")
            arguments = params.get("arguments", {})

            _mcp_status["last_tool_call"] = tool_name
            result_content = []

            try:
                if tool_name == "send_request":
                    payload = AdvancedRequestPayload(
                        method=arguments.get("method", "GET"),
                        url=arguments.get("url", ""),
                        headers=arguments.get("headers", ""),
                        body=arguments.get("body", ""),
                        params=arguments.get("params", "")
                    )
                    out = send_request_advanced(payload)
                    result_content = [{"type": "text", "text": json.dumps(out, indent=2)}]

                elif tool_name == "list_collections":
                    cols = get_collections()
                    result_content = [{"type": "text", "text": json.dumps(cols, indent=2)}]

                elif tool_name == "get_history":
                    limit = arguments.get("limit", 20)
                    hist = get_history()[:limit]
                    result_content = [{"type": "text", "text": json.dumps(hist, indent=2)}]

                else:
                    res = {
                        "jsonrpc": "2.0",
                        "id": msg_id,
                        "error": {"code": -32601, "message": f"Unknown tool: {tool_name}"}
                    }
                    self._set_headers(404)
                    self.wfile.write(json.dumps(res).encode('utf-8'))
                    return

                res = {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {"content": result_content}
                }
                self._set_headers(200)
                self.wfile.write(json.dumps(res).encode('utf-8'))
                return

            except Exception as ex:
                res = {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "error": {"code": -32603, "message": str(ex)}
                }
                self._set_headers(500)
                self.wfile.write(json.dumps(res).encode('utf-8'))
                return

        # Default response for ping/notifications
        self._set_headers(200)
        self.wfile.write(json.dumps({"jsonrpc": "2.0", "id": msg_id, "result": {}}).encode('utf-8'))

def start_mcp_server(port=8000):
    global _mcp_server_thread, _mcp_server_instance, _mcp_status
    if _mcp_status["active"]:
        return {"ok": True, "message": "MCP server already running", "port": _mcp_status["port"]}

    try:
        server = HTTPServer(('127.0.0.1', port), MCPHTTPRequestHandler)
        _mcp_server_instance = server
        _mcp_status["active"] = True
        _mcp_status["port"] = port

        def serve():
            server.serve_forever()

        _mcp_server_thread = threading.Thread(target=serve, daemon=True)
        _mcp_server_thread.start()
        logger.info(f"MCP Server started on port {port}")
        return {"ok": True, "message": f"MCP server started on http://127.0.0.1:{port}", "port": port}
    except Exception as e:
        logger.error(f"Failed to start MCP Server: {e}")
        return {"ok": False, "error": str(e)}

def stop_mcp_server():
    global _mcp_server_instance, _mcp_status
    instance = _mcp_server_instance
    if instance:
        # shutdown() is blocking — run in bg thread to avoid freezing IPC
        t = threading.Thread(target=instance.shutdown, daemon=True)
        t.start()
        _mcp_server_instance = None
    _mcp_status["active"] = False
    logger.info("MCP Server stopped")
    return {"ok": True, "message": "MCP server stopped"}

def get_mcp_status():
    return dict(_mcp_status)

def get_mcp_config():
    port = _mcp_status["port"]
    return {
        "mcpServers": {
            "requests-studio": {
                "url": f"http://127.0.0.1:{port}",
                "description": "Requests Studio API Execution Server"
            }
        }
    }

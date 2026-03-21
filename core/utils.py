import json
import re
from typing import Dict, Any

def _parse_headers(raw: str):
    raw = (raw or '').strip()
    if not raw:
        return {}
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            return parsed
        if isinstance(parsed, list):
            headers = {}
            for item in parsed:
                if not item or not isinstance(item, dict): continue
                if not item.get('enabled', True): continue
                k = item.get('key')
                v = item.get('value')
                if k:
                    headers[k] = '' if v is None else v
            return headers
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
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            params = {}
            for item in parsed:
                if not item or not isinstance(item, dict): continue
                if not item.get('enabled', True): continue
                k = item.get('key')
                v = item.get('value')
                if k:
                    params[k] = '' if v is None else v
            return params
    except Exception:
        pass
    try:
        from urllib.parse import parse_qsl
        items = parse_qsl(raw)
        return dict(items)
    except Exception:
        return None

def substitute_variables(text: str, variables: dict) -> str:
    if not text or not variables:
        return text
    def replace(match):
        var_name = match.group(1).strip()
        return str(variables.get(var_name, match.group(0)))
    return re.sub(r'\{\{(.*?)\}\}', replace, text)

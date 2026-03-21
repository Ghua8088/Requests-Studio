try:
    from mitmproxy import http as mitm_http
    from mitmproxy.tools.dump import DumpMaster
    from mitmproxy.options import Options as MitmOptions
    print("SUCCESS: mitmproxy imports work")
except ImportError as e:
    print(f"FAILURE: {e}")
except Exception as e:
    print(f"ERROR: {e}")

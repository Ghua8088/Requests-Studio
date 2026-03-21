def _analyze_health(resp):
    """Calculates a health and security score based on response headers."""
    score = 100
    issues = []
    
    # Security Headers check
    security_headers = {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY or SAMEORIGIN',
        'Content-Security-Policy': 'Defined',
        'Strict-Transport-Security': 'HSTS',
        'Referrer-Policy': 'Defined'
    }
    
    for h, desc in security_headers.items():
        if h not in resp.headers:
            score -= 10
            issues.append({'type': 'security', 'severity': 'medium', 'msg': f'Missing {h} header ({desc})'})
            
    # Performance checks
    if resp.elapsed.total_seconds() > 1.0:
        score -= 15
        issues.append({'type': 'perf', 'severity': 'high', 'msg': 'Slow response time (> 1s)'})
    
    if len(resp.content) > 1024 * 1024: # 1MB
        score -= 5
        issues.append({'type': 'perf', 'severity': 'low', 'msg': 'Large payload size (> 1MB)'})

    # Compression check
    if 'Content-Encoding' not in resp.headers and len(resp.content) > 2048:
        score -= 10
        issues.append({'type': 'perf', 'severity': 'medium', 'msg': 'No compression (Gzip/Brotli) detected'})

    return {
        'score': max(0, score),
        'issues': issues
    }

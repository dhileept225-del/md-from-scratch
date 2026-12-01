import http.server, os, sys
ROOT = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def send_head(s):
        p = s.path.split('?')[0].split('#')[0]
        if p != '/' and p.endswith('/'): p = p[:-1]
        fs = os.path.join(ROOT, p.lstrip('/'))
        if not os.path.splitext(p)[1] and p != '/' and os.path.isfile(fs + '.html'): s.path = p + '.html'
        elif p != '/' and not os.path.exists(fs):
            s.path = '/404.html'; f = open(os.path.join(ROOT, '404.html'), 'rb')
            s.send_response(404); s.send_header('Content-type', 'text/html'); s.end_headers(); return f
        return super().send_head()
    def log_message(s, *a): pass
http.server.ThreadingHTTPServer(('', int(sys.argv[2])), H).serve_forever()

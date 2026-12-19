# سيرفر تجربة محلي: python3 tools/serve.py 8080
import http.server, sys
H = http.server.SimpleHTTPRequestHandler; H.extensions_map.update({'.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary'}); H.log_message = lambda *a: None
http.server.ThreadingHTTPServer.request_queue_size = 128
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8080), H).serve_forever()

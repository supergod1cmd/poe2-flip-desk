#!/usr/bin/env python3
"""Copies web/dist/index.html into desktop/app/index.html.

To build an installer that joins your own Supabase group automatically, set
PFD_SUPABASE_URL and PFD_SUPABASE_KEY (the *publishable* key, never the secret one).
Do not publish installers built that way: anyone with them can use your group.
"""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, '..', 'web', 'dist', 'index.html'), encoding='utf-8').read()
u, k = os.environ.get('PFD_SUPABASE_URL', '').strip().rstrip('/'), os.environ.get('PFD_SUPABASE_KEY', '').strip()
if u and k:
    if k.startswith('sb_secret_'): raise SystemExit('That is the secret key. Use the publishable key.')
    tag = '<script type="application/json" id="invite">null</script>'
    assert src.count(tag) == 1
    src = src.replace(tag, '<script type="application/json" id="invite">' + json.dumps({'u': u, 'k': k}).replace('<', '\\u003c') + '</script>')
    print('group invite built in:', u)
os.makedirs(os.path.join(here, 'app'), exist_ok=True)
open(os.path.join(here, 'app', 'index.html'), 'w', encoding='utf-8').write(src)
print('desktop/app/index.html', len(src))

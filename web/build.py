#!/usr/bin/env python3
"""Builds the single-file app (web/dist/index.html) from web/src.html.

Optional local assets, never committed (see .gitignore):
  web/local/sprite.b64  base64 WebP sprite of the 12 base currency icons (12x13 grid).
                        Without it the app shows the icons it downloads at runtime.
Music for the Jewish look: web/assets/hava-nagila.mp3 (in the repo), or
web/local/song.b64 to override it. Without either, a built-in synthesizer plays the tune.
"""
import os
here = os.path.dirname(os.path.abspath(__file__))
def opt(name):
    p = os.path.join(here, 'local', name)
    return open(p).read().strip() if os.path.exists(p) else ''
src = open(os.path.join(here, 'src.html'), encoding='utf-8').read()
sprite, song = opt('sprite.b64'), opt('song.b64')
mp3 = os.path.join(here, 'assets', 'hava-nagila.mp3')
if not song and os.path.exists(mp3):
    import base64
    song = base64.b64encode(open(mp3, 'rb').read()).decode('ascii')
out = (src.replace('__HAS_SPRITE__', 'true' if sprite else 'false')
          .replace('__SPRITE__', sprite)
          .replace('__SONG__', song))
os.makedirs(os.path.join(here, 'dist'), exist_ok=True)
open(os.path.join(here, 'dist', 'index.html'), 'w', encoding='utf-8').write(out)
print('web/dist/index.html', len(out), 'bytes', '(with sprite)' if sprite else '', '(with song)' if song else '')

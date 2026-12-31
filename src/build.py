"""Joins the files in src/ into one page, ../index.html.
Run after changing any file here:  python3 src/build.py"""
from pathlib import Path

SRC = Path(__file__).resolve().parent
ORDER = ['content.js', 'taq_data.js', 'scene_bench.js', 'scene_tube.js', 'scene_gel.js', 'scene_soup.js',
         'scene_target.js', 'scene_active.js', 'scene_pores.js', 'core.js']
read = lambda name: (SRC / name).read_text(encoding='utf8')

scripts = ''.join(f'<script>\n/* ===== {name} ===== */\n' + read(name).replace('</script', '<\\/script') + '\n</script>\n' for name in ORDER)
page = read('shell.html').replace('<!--ABOUT-->', read('about.html')).replace('<!--SCRIPTS-->', scripts)
(SRC.parent / 'index.html').write_text(page, encoding='utf8')
print('index.html written,', len(page) // 1024, 'KB')

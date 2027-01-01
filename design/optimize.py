"""렌더 PNG → 웹용 WebP.  사용법: python design/optimize.py <PNG 폴더>"""
import sys, glob, os
from PIL import Image
out = os.path.join(os.path.dirname(__file__), '..', 'assets', '3d'); os.makedirs(out, exist_ok=True); tot = 0
SIZE = {'hero': 1200, 'doctor': 560, 'boss': 480, 'ic': 320, 'house': 220, 'pizza': 520, 'ufo': 220, 'unit': 96, 'ten': 300, 'hundred': 200}
for f in glob.glob(os.path.join(sys.argv[1], '*.png')):
    n = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGBA')
    if n != 'pizza_top': im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())
    m = next(v for k, v in SIZE.items() if n.startswith(k)); im.thumbnail((m, m), Image.LANCZOS)
    if n == 'ufo': n = 'star'
    p = os.path.join(out, n + '.webp'); im.save(p, quality=86, method=6); tot += os.path.getsize(p)
print('webp 합계 %.0f KB' % (tot / 1024))

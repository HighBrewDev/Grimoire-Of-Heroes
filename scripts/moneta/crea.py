# Rigenera le texture della moneta (effects/moneta/) dalle mappe PBR 4096 originali (Textures.zip nei file di progetto).
# Uso: python3 -I scripts/moneta/crea.py <cartella con PIECE_PIECE_BaseColor.png e PIECE_PIECE_Normal.png> [lato=1024]
# Serve Pillow. Il corpo della moneta (cilindro, UV affini) è in effects/moneta.js: le mappe sono un atlante con due ovali
# (testa di Napoleone a sinistra, "1 FRANC 1811" a destra), le UV delle due facce sono nel codice.
import sys
from pathlib import Path
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, lato = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 1024
out = Path(__file__).resolve().parents[2] / 'effects' / 'moneta'; out.mkdir(exist_ok=True)
for nome, f, q in [('colore', 'PIECE_PIECE_BaseColor.png', 82), ('normale', 'PIECE_PIECE_Normal.png', 88)]:
    im = Image.open(src / f).convert('RGB').resize((lato, lato), Image.LANCZOS)
    im.save(out / f'moneta-{nome}.webp', 'WEBP', quality=q, method=6)
    print(nome, (out / f'moneta-{nome}.webp').stat().st_size, 'byte')

"""
Monta os fundos da hero a partir do banner da isolada.

O original (banner-shayenne-everton.webp, 1672x941) traz o Prof. Everton na
metade esquerda, o emblema do leão no meio e a Prof.ª Shayenne na direita.
Esta live é só dela, então o Everton sai sempre.

Sai UM arquivo: o recorte da Shayenne para o fundo do celular.

No desktop o fundo da hero é o CHOQUE — o emblema do CPPEM e o brasão da
PMPE se encontrando no meio (ver a seção "O CHOQUE" em styles.css). Lá o
texto ocupa a esquerda e o formulário a direita: não sobra faixa livre para
um rosto, e a Shayenne terminaria com a cara atrás do cartão. Ela aparece na
assinatura da hero e na seção da professora.

No celular, coluna única, ela entra como textura bem apagada atrás do texto,
abaixo do choque.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ORIGEM = ROOT.parent / "isoladaShayenne" / "public" / "banner-shayenne-everton.webp"
PUBLIC = ROOT / "public"

src = Image.open(ORIGEM).convert("RGB")
W, H = src.size
print(f"origem: {W}x{H}")

# ─── MOBILE: a Shayenne inteira ────────────────────────────────────
mobile = src.crop((980, 0, W, H))
mobile.save(PUBLIC / "banner-shayenne-mobile.webp", "WEBP", quality=86, method=6)
print(f"mobile: {mobile.size[0]}x{mobile.size[1]} -> banner-shayenne-mobile.webp")

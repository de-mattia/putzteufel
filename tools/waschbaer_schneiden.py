"""Schneidet die fünf Waschbär-Köpfe fürs Stimmungsbarometer aus Christophs Blatt.

Aufruf im Projektordner:  py tools/waschbaer_schneiden.py
Benötigt Pillow, NumPy und SciPy (py -m pip install pillow numpy scipy).

Quelle: icons/waschbaer-quelle.png – fünf Köpfe in roten Kreisen auf schwarzem Grund,
obere Reihe sauer, grummelig, skeptisch, untere Reihe zufrieden, begeistert.
Ergebnis: icons/waschbaer-0.webp (sauer) … -4.webp (begeistert), 512 × 512, außen transparent,
Kreis so groß wie in der Icon-Quelle; nichts ragt über den runden Ausschnitt der App hinaus.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ORDNER = Path(__file__).resolve().parent.parent / "icons"
BLATT = ORDNER / "waschbaer-quelle.png"
ICON_QUELLE = ORDNER / "putzteufel-icon-quelle.webp"
GROESSE = 512


def kreis_fit(xs, ys):
    """Kreis durch Randpunkte (kleinste Quadrate) → Mitte x, Mitte y, Radius."""
    a = np.c_[2 * xs, 2 * ys, np.ones(len(xs))]
    cx, cy, c = np.linalg.lstsq(a, xs**2 + ys**2, rcond=None)[0]
    return cx, cy, np.sqrt(c + cx**2 + cy**2)


def rot_von(bild):
    return (bild[:, :, 0] > 200) & (bild[:, :, 1] < 70) & (bild[:, :, 2] < 70)


def kreisrand(maske, rot):
    """Der rote Kreis: Randpixel der Form, die an Rot grenzen (Ohren sind schwarz-weiß)."""
    rand = maske & ~ndi.binary_erosion(maske, iterations=2)
    ys, xs = np.where(rand & ndi.binary_dilation(rot, iterations=3))
    return kreis_fit(xs.astype(float), ys.astype(float))


def main():
    # Verhältnis Kreisradius : halbe Bildkante wie bei der Icon-Quelle
    q = np.array(Image.open(ICON_QUELLE).convert("RGBA")).astype(int)
    anteil = kreisrand(q[:, :, 3] > 128, rot_von(q))[2] / (q.shape[1] / 2)

    bild = np.array(Image.open(BLATT).convert("RGB")).astype(int)
    hoehe, breite = bild.shape[:2]
    # Hintergrund = dunkle Fläche, die den Bildrand berührt
    lab, _ = ndi.label(bild.max(axis=2) < 40)
    rand = set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1])
    rand.discard(0)
    vorder = ~np.isin(lab, list(rand))
    # schwarze Umrisse gehören zum Bild: schließen und Löcher füllen
    form = ndi.binary_closing(vorder, ndi.generate_binary_structure(2, 1), iterations=8, border_value=0)
    form = ndi.binary_fill_holes(form)
    lab, n = ndi.label(form)
    flaechen = ndi.sum(form, lab, range(1, n + 1))
    koepfe = [i + 1 for i, f in enumerate(flaechen) if f > 50000]
    assert len(koepfe) == 5, f"5 Köpfe erwartet, gefunden: {len(koepfe)}"
    mitten = {i: np.argwhere(lab == i).mean(axis=0) for i in koepfe}  # (y, x)
    koepfe.sort(key=lambda i: (round(mitten[i][0] / (hoehe / 2.5)), mitten[i][1]))

    rot = rot_von(bild)
    for stufe, i in enumerate(koepfe):
        maske = lab == i
        cx, cy, r = kreisrand(maske, rot)
        for j in range(1, n + 1):  # kleine Teile in der Nähe (Funken) dazu
            if j not in koepfe:
                y, x = np.argwhere(lab == j).mean(axis=0)
                if np.hypot(x - cx, y - cy) < r * 1.3:
                    maske |= lab == j
        ys, xs = np.where(maske)
        halb = max(r / anteil, np.hypot(xs - cx, ys - cy).max() / 0.97)

        rgba = np.zeros((hoehe, breite, 4), np.uint8)
        rgba[:, :, :3] = bild
        alpha = ndi.gaussian_filter(maske.astype(float), 0.7)
        rgba[:, :, 3] = (np.clip(alpha * 1.3, 0, 1) * 255).astype(np.uint8)
        kopf = Image.fromarray(rgba, "RGBA").crop(
            (round(cx - halb), round(cy - halb), round(cx + halb), round(cy + halb))
        )
        name = f"waschbaer-{stufe}.webp"
        kopf.resize((GROESSE, GROESSE), Image.LANCZOS).save(ORDNER / name, quality=88, method=6)
        print("geschrieben:", name)


if __name__ == "__main__":
    main()

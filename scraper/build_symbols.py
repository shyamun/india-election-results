"""Writes site/symbols.js: simple icons, drawn for this site, of the election symbols of the main parties.

Run: python3 scraper/build_symbols.py [--preview]   (--preview also writes /tmp/sheet.svg)
"""
import json, math, os, sys

def star(cx, cy, r, inner=0.42, n=5, rot=-90):
    pts = []
    for i in range(2 * n):
        rr = r if i % 2 == 0 else r * inner
        a = math.radians(rot + i * 180 / n)
        pts.append("%.2f,%.2f" % (cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return '<polygon points="%s"/>' % " ".join(pts)

S = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"'
def g(inner):  # stroked group
    return '<g %s>%s</g>' % (S, inner)

ICONS = {
 "lotus": '<path d="M12 3.5c2.2 3.2 2.6 7 0 10.6-2.6-3.6-2.2-7.4 0-10.6z"/><path d="M4.6 7.6c3.2.9 5.8 3.5 6.6 6.8-3.4-.4-6-2.9-6.6-6.8z"/><path d="M19.4 7.6c-3.2.9-5.8 3.5-6.6 6.8 3.4-.4 6-2.9 6.6-6.8z"/><path d="M1.8 12.2c3.2.1 6.8 1.5 9.4 3.4-3.6 1-7.2-.1-9.4-3.4z"/><path d="M22.2 12.2c-3.2.1-6.8 1.5-9.4 3.4 3.6 1 7.2-.1 9.4-3.4z"/><path d="M3.5 17.2h17c-1.6 2-4.8 3-8.5 3s-6.9-1-8.5-3z"/>',
 "hand": '<path d="M8.4 21.5C6 20.2 4.3 17.6 4.3 14.6v-3.4a1.3 1.3 0 0 1 2.6 0v3.2h.7V5.3a1.3 1.3 0 0 1 2.6 0v7.4h.7V3.8a1.3 1.3 0 0 1 2.6 0v8.9h.7V4.8a1.3 1.3 0 0 1 2.6 0v8.4h.7V7.4a1.3 1.3 0 0 1 2.6 0v7.4c0 3.8-2.8 6.7-6.4 6.7z"/>',
 "broom": '<path d="M16.2 1.8l1.5.9-5.2 9-1.5-.9z"/><path d="M10.3 10.6l3.6 2.1c.2 3.1-1.3 6.8-3.8 9.5-2-.5-5-2.2-6.2-3.7 2.2-1.6 3.6-5 6.4-7.9z"/><path d="M8.3 14.9l3.4 2M6.7 17.4l3.3 1.9" stroke="#fff" stroke-width=".6" opacity=".6"/>',
 "flowers": "".join('<circle cx="%.2f" cy="%.2f" r="1.55"/>' % (cx + 2.1 * math.cos(math.radians(a)), cy + 2.1 * math.sin(math.radians(a))) for cx, cy in ((7, 6.2), (17, 6.2)) for a in range(-90, 270, 72)) + '<circle cx="7" cy="6.2" r="1.1" fill="#fff"/><circle cx="17" cy="6.2" r="1.1" fill="#fff"/><path d="M6.4 9.6h1.2l1.4 11.4H7.7zM16.4 9.6h1.2L16.3 21H15z"/><path d="M2.8 21.6c1-3.4 2.7-5.6 4.4-6.7-1.1 2.2-1.6 4.4-1.7 6.7zM21.2 21.6c-1-3.4-2.7-5.6-4.4-6.7 1.1 2.2 1.6 4.4 1.7 6.7zM11.4 21.6c-.6-3.2-.2-6.4 1-8.7.4 2.7.4 5.9-.1 8.7z"/>',
 "bicycle": g('<circle cx="5.5" cy="16" r="3.8"/><circle cx="18.5" cy="16" r="3.8"/><path d="M5.5 16l4-7.2h6.3L18.5 16M9.5 8.8l3.3 7.2H5.5M12.8 16l3-7.2M8 6.6h3M14.6 6h2.8"/>'),
 "elephant": '<path d="M8.2 6.2h8.3c2.9 0 4.7 2 4.7 4.7V15h-1.3v5.2h-2.7V16h-5.1v4.2H9.4v-4.6c-1.6-.5-2.6-1.6-3-2.9-.6 1.3-1 2.8-1 4.4 0 .9.6 1.6 1.4 1.7v1.3c-1.9 0-3.4-1.4-3.4-3.4 0-3.3 1-6.4 2.4-8.4.6-1.3 1.3-2.1 2.4-2.1z"/><path d="M8.1 6.6c-1.5.7-2.2 2.1-2.1 3.8 1.1.5 2.4.2 3.2-.7z" fill="#fff" opacity=".45"/><circle cx="7.6" cy="9.2" r=".55" fill="#fff"/>',
 "hammer_sickle_star": '<path d="M13.8 4.6a8.2 8.2 0 0 1-5.6 15.3l-.7-1.7a6.4 6.4 0 0 0 4.6-11.9z"/><path d="M8.6 18.4l-3.7 3.7-1.4-1.4 3.7-3.7z"/><path d="M5.2 9.6l3-3 2.6 2.6-.9.9 8.2 8.2-1.7 1.7-8.2-8.2-.9.9z"/>' + star(19, 4.5, 3),
 "corn_sickle": '<path d="M10.5 3.8a8 8 0 0 1-3 15.6l-.5-1.7a6.3 6.3 0 0 0 2.4-12.3z"/><path d="M7.6 18.4l-3.4 3.4-1.3-1.3 3.4-3.4z"/>' + g('<path d="M12.5 21.5c1-5 2.8-9.5 5.6-13M15.5 21.5c0-5 .9-9.8 3.2-14"/>') + "".join('<ellipse cx="%.1f" cy="%.1f" rx="1.5" ry=".9" transform="rotate(%d %.1f %.1f)"/>' % (x, y, r, x, y) for x, y, r in [(18.3, 5.6, -55), (17.1, 7.3, -55), (19.7, 7.1, -55), (16.2, 9.2, -55), (18.6, 9.1, -55), (20.2, 3.9, -75), (19.4, 5.2, -75), (21.2, 5.6, -75), (19.0, 11, -75), (21.0, 9.3, -75)]),
 "rising_sun": '<path d="M5.5 16.5a6.5 6.5 0 0 1 13 0z"/><path d="M1.5 16.5h21v1.6h-21zM6 20h12v1.4H6z"/>' + g('<path d="M12 3.5v3M4.2 6.8l2.1 2.1M19.8 6.8l-2.1 2.1M1.8 12.3l2.9.8M22.2 12.3l-2.9.8"/>'),
 "two_leaves": '<path d="M11.4 21.5c.2-4.2-.6-8-3-10.8C6 8 3.2 7 1.8 7.2c-.3 3.6 1.6 7 4.6 8.4 1.7.8 3.3.8 4.4.3"/><path d="M12.6 21.5c-.2-4.6.8-9.2 3.6-12.4 2.2-2.6 4.8-3.8 6.3-3.6.4 3.9-1.6 7.8-4.8 9.4-1.8.9-3.6.9-4.8.3"/>' + g('<path d="M12 21.5v-2"/>'),
 "wheel": '<path fill-rule="evenodd" d="M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21zm0 2.3a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4z"/><circle cx="12" cy="12" r="2"/>' + "".join('<path d="M11.4 3.5h1.2v17h-1.2z" transform="rotate(%d 12 12)"/>' % a for a in (0, 30, 60, 90, 120, 150)),
 "fan": '<path d="M11.2 1.5h1.6v6.2h-1.6z"/><circle cx="12" cy="10" r="2.2"/><path d="M13.8 9.2c3-1.2 6.9-1.4 9.2-.4-1.3 1.9-5.4 3.1-8.8 2.6zM10.3 11.1c-2.1 2.5-3.6 6-3.5 8.6 2.3-.6 4.8-4 5.4-7.3zM10.2 9.2C7.2 8 3.3 7.8 1 8.8c1.3 1.9 5.4 3.1 8.8 2.6z"/>',
 "conch": '<path d="M5 13.2C5 8 8.7 3.6 13.6 3.1c3.4-.3 5.9 2.1 5.9 5.4 0 2.3-1.5 4-3.5 4.6 1.6 1.3 2.3 3.3 1.9 5.4-.4 2.2-2.4 3.7-4.6 3.7-2.7 0-4.7-1.9-6.3-4.5L4.3 20.4 3 19.1l3.3-3.7C5.5 14.8 5 14 5 13.2z"/>' + g('<path d="M13.7 6.4c1.6 0 2.7 1 2.7 2.4s-1.2 2.4-2.6 2.4-2.3-.9-2.3-2" stroke="#fff" stroke-width="1" opacity=".7"/>'),
 "bow_arrow": g('<path d="M5 3.5c7.8 1.5 13 7.2 15.5 15"/><path d="M5 3.5l15.5 15" stroke-width=".9"/><path d="M3.5 20.5L17.5 6.5"/><path d="M17.5 6.5l-3.6.3M17.5 6.5l-.3 3.6"/><path d="M3.5 20.5l2.6-.2M3.5 20.5l.2-2.6"/>'),
 "torch": '<path d="M10.3 12h3.4l-.9 10h-1.6z"/><path d="M8.8 10.2h6.4v1.8H8.8z"/><path d="M12 1.5c1.2 2 3.5 3.4 3.5 6.1 0 1.4-.6 2.3-1.3 2.6.2-1.4-.6-2.5-1.3-3-.2 1.2-.8 2-1.6 2.5-.5-.8-.7-1.6-.6-2.4-1 .7-1.5 1.7-1.3 2.9C8.6 9.8 8.3 8.7 8.5 7.6 8.9 4.9 11.5 4 12 1.5z"/>',
 "clock": '<circle cx="12" cy="13" r="7.3"/><circle cx="5.2" cy="5.2" r="2.4"/><circle cx="18.8" cy="5.2" r="2.4"/><path d="M6 19.5l-1.8 2.5M18 19.5l1.8 2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="13" r="5.6" fill="#fff"/><path d="M11.3 8.6h1.4v4.6l3 1.8-.7 1.2-3.7-2.2z"/>',
 "lantern": '<path d="M12 1.6c2.6 0 4.4 1.8 4.4 3.8h-1.6c0-1.2-1.2-2.2-2.8-2.2S9.2 4.2 9.2 5.4H7.6c0-2 1.8-3.8 4.4-3.8z"/><path d="M8 5.6h8v1.8H8z"/><path d="M9.4 7.4h5.2c1.6 1.4 2.6 3.6 2.6 5.8s-1 4.4-2.6 5.8H9.4c-1.6-1.4-2.6-3.6-2.6-5.8s1-4.4 2.6-5.8z"/><path d="M12 10.2c.9 1 1.4 1.9 1.4 2.9a1.4 1.4 0 0 1-2.8 0c0-1 .5-1.9 1.4-2.9z" fill="#fff"/><path d="M6.8 19h10.4v2.4H6.8z"/>',
 "arrow": '<path d="M12 1.5l4.2 6h-3.1v14h-2.2v-14H7.8z"/><path d="M10.9 18l-2.4 3.4v-3.3l2.4-2.6zM13.1 18l2.4 3.4v-3.3l-2.4-2.6z"/>',
 "car": '<path d="M2.2 15.2v-2.4c0-.9.6-1.6 1.5-1.8l2.6-.6L8.6 6.6c.4-.6 1-.9 1.7-.9h4.2c.7 0 1.3.3 1.7.8l3 3.7 1.8.4c.9.2 1.5 1 1.5 1.9v2.7c0 .5-.4.9-.9.9h-1.2a2.8 2.8 0 0 0-5.4 0H9.2a2.8 2.8 0 0 0-5.4 0H3.1c-.5 0-.9-.4-.9-.9z"/><path d="M9.6 7.4h2.2v2.9H7.8zM13.2 7.4h1.5l2.3 2.9h-3.8z" fill="#fff" opacity=".8"/><circle cx="6.5" cy="16.4" r="2"/><circle cx="17.3" cy="16.4" r="2"/>',
 "ladder": g('<path d="M7.5 22L10 2M16.5 22L14 2M9.3 7.5h5.2M8.7 12h6.6M8.1 16.5h7.8"/>'),
 "kite": '<path d="M12 1.5l6.5 8.5L12 19.5 5.5 10z"/><path d="M12 1.5v18M5.5 10h13" stroke="#fff" stroke-width=".8" opacity=".7"/>' + g('<path d="M12 19.5c-1 1.4.8 1.6-.2 3"/>'),
 "plough": '<path d="M2 6.2l1-1.4 15.4 10.4-1 1.4z"/><path d="M16.2 13.6l3.8 2.6-1.2 5.6-5-4.4z"/><path d="M8.8 10.6l1.6.4-3 9.2-1.6-.4z"/><path d="M1.6 3.6h4.6v1.6H1.6z"/>',
 "scales": '<path d="M11.2 3.5h1.6v16h-1.6zM7 19.5h10v2H7zM3.6 5.6h16.8v1.5H3.6z"/><circle cx="12" cy="3" r="1.4"/>' + g('<path d="M5 6.4l-2.6 7M5 6.4l2.6 7M19 6.4l-2.6 7M19 6.4l2.6 7"/>') + '<path d="M1.5 13.2h7a3.5 3.5 0 0 1-7 0zM15.5 13.2h7a3.5 3.5 0 0 1-7 0z"/>',
 "helicopter": '<path d="M3 4.2h18v1.4H3z"/><path d="M11.3 5.4h1.4v2.2h-1.4z"/><path d="M7.4 9.5c0-1.3 1-2.2 2.3-2.2h3.6c3 0 5.2 2.2 5.2 4.8v.7H22v1.6h-3.6c-.6 1.6-2.1 2.6-3.9 2.6H9.8c-1.3 0-2.4-1-2.4-2.4z"/><path d="M8.9 9h2.6v3H8.9z" fill="#fff" opacity=".75"/>' + g('<path d="M8.8 16.8v2.6M15 16.8v2.6M6 19.6h12.5"/>'),
 "tumbler": '<path d="M5.2 3h13.6l-2 18.4H7.2z"/><path d="M6.6 8.2h10.8l-1.3 11.6H7.9z" fill="#fff" opacity=".45"/>',
 "book": '<path d="M2 5.2c3.2-.8 6.6-.4 9.2 1.4v14.2c-2.6-1.6-6-2-9.2-1.2zM22 5.2c-3.2-.8-6.6-.4-9.2 1.4v14.2c2.6-1.6 6-2 9.2-1.2z"/>',
 "star": star(12, 12.4, 10.5),
 "mango": '<path d="M13.6 6.5c4.4.3 7.4 3.7 7.4 7.8 0 4.4-3.6 7.6-8.4 7.6-5.6 0-9.6-3.4-9.6-7.4 0-2.6 1.8-4.2 4-4.2 1.9 0 3 1.1 4.4 1.1 1.6 0 1-4.6 2.2-4.9z"/><path d="M13.2 6.6c-.3-1.6.3-3.2 1.6-4.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M14.6 3.6c1.8-1.6 4.4-1.8 6-.6-1.4 1.8-4 2.4-6 .6z"/>',
 "spectacles": g('<circle cx="6.5" cy="13.5" r="4"/><circle cx="17.5" cy="13.5" r="4"/><path d="M10.5 13.5c.9-1 2.1-1 3 0M2.5 12.6L1.2 9M21.5 12.6L22.8 9"/>'),
 "hand_pump": '<path d="M8.6 7h5.2v12.6H8.6z"/><path d="M6.6 19.2h9.2v2.4H6.6z"/><path d="M13.6 9.4h4.2v1.4h-2.8v2.6h-1.4z"/><path d="M8 5.2h6.4V7H8z"/><path d="M14 5.6l7.6-3.4.6 1.4-7.6 3.4z"/><path d="M15.6 14.6c.6.9.9 1.6.9 2.2a.9.9 0 0 1-1.8 0c0-.6.3-1.3.9-2.2z"/>',
 "umbrella": '<path d="M1.6 12C2.4 6.6 6.8 2.8 12 2.8s9.6 3.8 10.4 9.2c-1.2-.9-2.4-1.2-3.5-1-.9-.9-2.2-1.4-3.5-1.2-1-.9-2.2-1.3-3.4-1.2-1.2-.1-2.4.3-3.4 1.2-1.3-.2-2.6.3-3.5 1.2-1.1-.2-2.3.1-3.5 1z"/><path d="M11.2 9.4h1.6v9.8c0 1.6-1.2 2.6-2.6 2.6s-2.6-1-2.6-2.4h1.6c0 .6.4 1 1 1s1-.4 1-1z"/>',
 "lamp": '<path d="M2.8 13.2h18.4c-.6 3.4-4.4 6-9.2 6s-8.6-2.6-9.2-6z"/><path d="M19.6 13.2l2.6-3 .8.7-2 3.1z"/><path d="M8.6 19.2h6.8v2.4H8.6z"/><path d="M12 3c1.6 2.1 2.6 3.7 2.6 5.3a2.6 2.6 0 0 1-5.2 0C9.4 6.7 10.4 5.1 12 3z"/>',
 "flag3": '<path d="M4 2h1.6v20H4z"/><path d="M5.6 3h15l-3 5 3 5h-15z"/>' + "".join(star(x, 8, 1.6).replace("<polygon", '<polygon fill="#fff"') for x in (9, 12.6, 16.2)),
 "spade_stoker": '<path d="M4.6 3.2l1.3-1 12.2 15.4-1.3 1z"/><path d="M16 15.6l3.6-1.9 2.6 3.3c.6.8.5 1.9-.3 2.5l-2.2 1.8c-.8.6-1.9.5-2.5-.3l-2.6-3.3z"/><path d="M19.4 2.2l1.3 1L7.8 20l-1.3-1z"/><path d="M6.2 18.7l-2.6 1.2.8 1.8 2.7-1.4z"/>',
 "lock_key": '<path d="M5 9.8h10.4c.7 0 1.2.5 1.2 1.2v8.4c0 .7-.5 1.2-1.2 1.2H5c-.7 0-1.2-.5-1.2-1.2V11c0-.7.5-1.2 1.2-1.2z"/>' + g('<path d="M6.8 9.8V7a3.4 3.4 0 0 1 6.8 0v2.8"/>') + '<circle cx="10.2" cy="14.4" r="1.3" fill="#fff"/><path d="M9.6 15h1.2v2.6H9.6z" fill="#fff"/><circle cx="19.2" cy="6.4" r="2.6"/><path d="M18.4 8.6h1.6v8.8h-1.6zM20 13.6h1.8V15H20zM20 11.2h1.4v1.3H20z"/>',
}

# party: [icon, symbol name, first year the party had it]
PARTIES = {
 "BJP": ["lotus", "Lotus", 1980], "INC": ["hand", "Hand", 1980], "INC(I)": ["hand", "Hand", 1980],
 "AAP": ["broom", "Broom", 2013], "AITC": ["flowers", "Flowers and grass", 1998],
 "SP": ["bicycle", "Bicycle", 1993], "TDP": ["bicycle", "Bicycle", 1983], "BSP": ["elephant", "Elephant", 1989],
 "AGP": ["elephant", "Elephant", 1985], "CPM": ["hammer_sickle_star", "Hammer, sickle and star", 1967],
 "CPI": ["corn_sickle", "Ears of corn and sickle", 1951], "DMK": ["rising_sun", "Rising sun", 1962],
 "ADMK": ["two_leaves", "Two leaves", 1977], "YSRCP": ["fan", "Ceiling fan", 2014], "BJD": ["conch", "Conch", 2000],
 "SHS": ["bow_arrow", "Bow and arrow", 1990], "JMM": ["bow_arrow", "Bow and arrow", 2000],
 "SHSUBT": ["torch", "Flaming torch", 2024], "NCP": ["clock", "Clock", 1999], "RJD": ["lantern", "Lantern", 1998],
 "JD(U)": ["arrow", "Arrow", 2004], "TRS": ["car", "Car", 2004], "BHRS": ["car", "Car", 2022],
 "IUML": ["ladder", "Ladder", 1960], "AIMIM": ["kite", "Kite", 1989], "JKN": ["plough", "Plough", 1977],
 "SAD": ["scales", "Scales", 1997], "LJPRV": ["helicopter", "Helicopter", 2021], "JSP": ["tumbler", "Glass tumbler", 2019],
 "NPEP": ["book", "Book", 2014], "MNF": ["star", "Star", 1987], "SWA": ["star", "Star", 1962],
 "PMK": ["mango", "Mango", 1989], "INLD": ["spectacles", "Spectacles", 1999], "RLD": ["hand_pump", "Hand pump", 1999],
 "SDF": ["umbrella", "Umbrella", 1994], "BJS": ["lamp", "Lamp", 1951], "CPI(ML)(L)": ["flag3", "Flag with three stars", 1995],
 "JD": ["wheel", "Wheel", 1989], "RSP": ["spade_stoker", "Spade and stoker", 1952], "AIUDF": ["lock_key", "Lock and key", 2006],
}

out = ("// Party election symbols, drawn as simple icons for this site (MIT licence, like the code).\n"
       "// They are not ECI's artwork. Each entry: [icon, symbol name, first year the party used it].\n"
       "const SYMBOL_ICONS = " + json.dumps(ICONS, indent=0) + ";\n"
       "const PARTY_SYMBOLS = " + json.dumps(PARTIES) + ";\n")
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site", "symbols.js"), "w").write(out)
if "--preview" not in sys.argv:
    sys.exit(0)
# preview sheet (needs nothing; render /tmp/sheet.svg with any SVG viewer)
cells = []
for i, (p, (icon, name, y)) in enumerate(PARTIES.items()):
    x, yy = (i % 8) * 90, (i // 8) * 90
    cells.append('<g transform="translate(%d %d)"><g transform="translate(17 5) scale(2.3)" color="#c2410c" fill="currentColor">%s</g><text x="45" y="80" font-size="11" text-anchor="middle" font-family="sans-serif">%s</text></g>' % (x, yy, ICONS[icon], p))
rows = (len(PARTIES) + 7) // 8
open("/tmp/sheet.svg", "w").write('<svg xmlns="http://www.w3.org/2000/svg" width="720" height="%d" style="background:#fff"><rect width="100%%" height="100%%" fill="#fff"/>%s</svg>' % (rows * 90, "".join(cells)))

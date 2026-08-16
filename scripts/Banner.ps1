#Requires -Version 7
<#
.SYNOPSIS
    Generate the wordpress.org header banners.

.DESCRIPTION
    Composes banner-772x250.png and banner-1544x500.png into wporg-assets/ from
    a photo the plugin already ships, so the banner shows what the plugin
    actually produces rather than an illustration of it.

    Both sizes are written every time. The retina file cannot be used on its
    own -- wordpress.org treats banner-1544x500 as an add-on to banner-772x250
    and ignores it when the smaller one is missing.

    The scrim is the plugin's own default overlay (55%), plus a gradient on the
    left so the type never lands on the bright part of the photo. The banner
    holds itself to the 4.5:1 the plugin's own contrast warning enforces:
    measured against the brightest backdrop under the text, the wordmark is
    6.12:1 and the tagline 4.83:1.

    Requires Python with Pillow, as Screenshots.ps1 does.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

$root = Get-RepoRoot
$photo = Join-Path $root 'plugin' 'assets' 'backgrounds' 'green-valley.webp'
$dest = Join-Path $root 'wporg-assets'

if (-not (Test-Path -LiteralPath $photo)) {
    Stop-WithError "Source photo is missing: $photo"
}

$script = @'
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

photo, dest = Path(sys.argv[1]), Path(sys.argv[2])

TITLE = "Open Maintenance Mode"
TAGLINE = "Maintenance mode and coming soon, free and open source"

# The plugin's own palette. See Settings::defaults().
TEXT = (248, 250, 252)
ACCENT = (56, 189, 248)
OVERLAY = 0.55

# The rule is a solid block, so it can be the accent proper. The tagline is
# 30px regular type and cannot: measured against the brightest backdrop it sits
# on, #38bdf8 gives 2.99:1, under the 4.5:1 the plugin's own contrast warning
# enforces. This lighter tint of the same hue measures 4.83:1.
TAGLINE_COLOR = (186, 230, 253)

FONTS = [
    "C:/Windows/Fonts/segoeuib.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
]
FONTS_REGULAR = [
    "C:/Windows/Fonts/segoeui.ttf",
    "C:/Windows/Fonts/arial.ttf",
]


def load(candidates, size):
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    raise SystemExit(
        "No usable font found. Tried: " + ", ".join(candidates)
    )


def build(width, height):
    scale = width / 1544

    im = Image.open(photo).convert("RGB")
    w, h = im.size
    ar = width / height

    # Centre-crop to the banner aspect, then resize. Cropping first keeps the
    # resize from squashing the mountains.
    if w / h > ar:
        nw = round(h * ar)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w / ar)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))

    im = im.resize((width, height), Image.LANCZOS)

    # Flat scrim at the plugin's default strength, then a stronger gradient on
    # the left so the text sits on the darkest part of the frame whatever the
    # photo is doing there.
    scrim = Image.new("RGB", (width, height), (15, 23, 42))
    im = Image.blend(im, scrim, OVERLAY)

    gradient = Image.new("L", (width, 1))
    for x in range(width):
        t = x / max(width - 1, 1)
        gradient.putpixel((x, 0), int(235 * max(0.0, 1.0 - t / 0.82) ** 1.25))
    im = Image.composite(scrim, im, gradient.resize((width, height)))

    draw = ImageDraw.Draw(im)

    title_font = load(FONTS, round(76 * scale))
    tag_font = load(FONTS_REGULAR, round(30 * scale))

    left = round(88 * scale)
    rule_h = max(2, round(4 * scale))
    gap = round(26 * scale)

    # Stack measured, not guessed. Fixed offsets put the accent rule through
    # the middle of the wordmark, because a font's drawn height is not its
    # point size.
    t_box = draw.textbbox((0, 0), TITLE, font=title_font)
    g_box = draw.textbbox((0, 0), TAGLINE, font=tag_font)
    t_h, g_h = t_box[3] - t_box[1], g_box[3] - g_box[1]

    block = t_h + gap + rule_h + gap + g_h
    y = (height - block) // 2

    draw.text((left - t_box[0], y - t_box[1]), TITLE, font=title_font, fill=TEXT)
    y += t_h + gap

    # A rule between wordmark and tagline, in the accent, echoing the admin.
    draw.rectangle(
        [left, y, left + round(132 * scale), y + rule_h], fill=ACCENT
    )
    y += rule_h + gap

    draw.text(
        (left - g_box[0], y - g_box[1]), TAGLINE, font=tag_font,
        fill=TAGLINE_COLOR,
    )

    out = dest / f"banner-{width}x{height}.png"
    im.save(out, optimize=True)
    print(f"  banner-{width}x{height}.png  {out.stat().st_size // 1024} KB")


build(1544, 500)
build(772, 250)
'@

$temp = Join-Path ([System.IO.Path]::GetTempPath()) 'openmm-banner.py'
Set-Content -LiteralPath $temp -Value $script -NoNewline

Write-Step 'Generating wporg-assets banners'
Invoke-Checked -Command 'python' -Arguments @($temp, $photo, $dest)

Remove-Item -LiteralPath $temp -Force

Write-Ok 'Banners written to wporg-assets/.'

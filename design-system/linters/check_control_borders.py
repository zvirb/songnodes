#!/usr/bin/env python3
"""WCAG 2.2 non-text contrast for control borders.

line-strong (the border of inputs, secondary buttons, chips and checkboxes) shall
reach 3:1 against bg, surface-1 and surface-2 in Dark, Light and Booth.

    python3 linters/check_control_borders.py
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SURFACES = ('bg', 'surface-1', 'surface-2')
THEMES = ('dark', 'light', 'booth')


def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def lum(h):
    r, g, b = (srgb_to_lin(x) for x in hex_to_rgb(h))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def cr(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def main():
    data = json.load(open(os.path.join(ROOT, 'tokens.json'), encoding='utf-8'))
    by = {t['name']: t['value'] for t in data['color']['tokens']}
    fails = []
    for theme in THEMES:
        border = by['line-strong'][theme]
        for surface in SURFACES:
            ratio = cr(border, by[surface][theme])
            if ratio < 3:
                fails.append(f'{theme}: line-strong {border} on {surface} {by[surface][theme]} is {ratio:.2f}:1')
    if fails:
        print('FAIL control-border contrast\n' + '\n'.join(fails))
        sys.exit(1)
    print(f'control borders: line-strong is at least 3:1 on {", ".join(SURFACES)} in {", ".join(THEMES)}')


if __name__ == '__main__':
    main()

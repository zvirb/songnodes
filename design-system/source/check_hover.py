#!/usr/bin/env python3
"""Touch-safe hover for source/css.

Hover selectors sit inside @media (hover: hover), do not match a disabled control,
and each one has an :active pair outside that query (press feedback on a touch screen).
A rule that only restyles an already-disabled control is left as a cancellation.

    python3 source/check_hover.py           # exit 1 when a file drifts
    python3 source/check_hover.py --write   # rewrite source/css in place
"""
import os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CSS = os.path.join(ROOT, 'source', 'css')
HOVER_Q = '@media (hover: hover)'
# The guard sits in :where() so that skipping disabled controls never outranks a pressed, selected or checked state.
GUARD = ':where(:not(:disabled):not([aria-disabled="true"]))'
WHERE = re.compile(r':where\(:not\((?::disabled|\[disabled\])\):not\(\[aria-disabled="true"\]\)\)')


def mask(s):
    chars = list(s)
    i, n = 0, len(s)
    while i < n:
        if s.startswith('/*', i):
            j = s.find('*/', i + 2)
            end = n if j < 0 else j + 2
            for k in range(i, end):
                if chars[k] != '\n':
                    chars[k] = ' '
            i = end
            continue
        if s[i] in '"\'':
            q = s[i]
            chars[i] = ' '
            i += 1
            while i < n:
                if s[i] == '\\' and i + 1 < n:
                    chars[i] = chars[i + 1] = ' '
                    i += 2
                    continue
                if s[i] == q:
                    chars[i] = ' '
                    i += 1
                    break
                if chars[i] != '\n':
                    chars[i] = ' '
                i += 1
            continue
        i += 1
    return ''.join(chars)


def scan(masked):
    """Style rules as dicts: selector span, body span, closing brace, parent context."""
    n = len(masked)
    i = 0
    prelude_at = 0
    opens = []
    context = []
    rules = []
    while i < n:
        c = masked[i]
        if c == '{':
            prelude = masked[prelude_at:i]
            kind = 'at' if prelude.strip().startswith('@') else ('style' if prelude.strip() else 'empty')
            parent = list(context)
            node = {'kind': kind, 'pre_s': prelude_at, 'pre_e': i, 'body_s': i + 1, 'parent': parent}
            if kind == 'style':
                rules.append(node)
            opens.append(node)
            if kind == 'at':
                p = prelude.strip().lower()
                if 'hover: hover' in p or 'hover:hover' in p:
                    context.append('hover')
                elif 'prefers-reduced-motion' in p or ('data-motion' in p and 'reduce' in p):
                    context.append('reduce')
                else:
                    context.append('at')
            else:
                context.append('style')
            prelude_at = i + 1
        elif c == '}':
            if opens:
                node = opens.pop()
                node['body_e'] = i
                node['end'] = i + 1
            if context:
                context.pop()
            prelude_at = i + 1
        elif c == ';' and (not opens or opens[-1]['kind'] != 'style'):
            prelude_at = i + 1
        i += 1
    return rules


def split_sel(s):
    parts, buf, depth, quote = [], [], 0, None
    for ch in s:
        if quote:
            buf.append(ch)
            if ch == quote:
                quote = None
            continue
        if ch in '"\'':
            quote = ch
            buf.append(ch)
            continue
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth = max(0, depth - 1)
        elif ch == ',' and depth == 0:
            parts.append(''.join(buf).strip())
            buf = []
            continue
        buf.append(ch)
    if ''.join(buf).strip():
        parts.append(''.join(buf).strip())
    return parts


def leading_split(text):
    masked = mask(text)
    m = re.search(r'\S', masked)
    if not m:
        return text, ''
    return text[:m.start()], text[m.start():]


def disabled_scope(sel):
    sel = WHERE.sub('', sel)
    stripped = re.sub(r':not\((?:[^()]|\([^()]*\))*\)', '', sel)
    return ':disabled' in stripped or '[aria-disabled' in stripped


def strip_guards(sel):
    sel = WHERE.sub('', sel)
    return sel.replace(':not(:disabled)', '').replace(':not([aria-disabled="true"])', '')


def guard(sel):
    """Keep disabled controls out of hover. A :not() after a pseudo-element is invalid CSS."""
    if ':hover' not in sel or disabled_scope(sel) or WHERE.search(sel):
        return sel
    bare = strip_guards(sel)
    cut = bare.find('::')
    if cut != -1 and cut < bare.find(':hover'):
        return bare[:cut] + GUARD + bare[cut:]
    if ':not(:disabled)' in sel and ':not([aria-disabled="true"])' in sel:
        return sel
    return sel.replace(':hover', ':hover' + GUARD)


def move_nots_before_pseudo(part):
    """Lightning CSS allows only :hover and :active after a pseudo-element."""
    cut = part.find('::')
    if cut == -1 or (':not(:disabled)' not in part[cut:] and ':not([aria-disabled="true"])' not in part[cut:]):
        return part
    bare = strip_guards(part)
    cut = bare.find('::')
    if disabled_scope(part):
        return bare
    return bare[:cut] + ':not(:disabled):not([aria-disabled="true"])' + bare[cut:]


def relocate_nots(text):
    masked = mask(text)
    edits = []
    for rule in scan(masked):
        if rule.get('kind') != 'style' or 'body_e' not in rule:
            continue
        raw = text[rule['pre_s']:rule['pre_e']]
        prefix, sel = leading_split(raw)
        parts = split_sel(sel)
        moved = [move_nots_before_pseudo(p) for p in parts]
        if moved == parts:
            continue
        new_sel = (',\n' if '\n' in sel else ', ').join(moved)
        edits.append((rule['pre_s'] + len(prefix), rule['pre_e'], new_sel))
    out = text
    for start, end, repl in sorted(edits, reverse=True):
        out = out[:start] + repl + out[end:]
    return out


def base(sel):
    s = strip_guards(sel)
    s = s.replace(':hover', '').replace(':active', '')
    return re.sub(r'\s+', ' ', s).strip()


def collect_active(text):
    found = set()
    for rule in scan(mask(text)):
        if 'body_e' not in rule:
            continue
        sel = leading_split(text[rule['pre_s']:rule['pre_e']])[1]
        for part in split_sel(sel):
            if ':active' in part:
                found.add(base(part))
    return found


def transform(text, active):
    """Return (new_text, active_set). active is updated with twins this file adds."""
    masked = mask(text)
    rules = [r for r in scan(masked) if 'body_e' in r and r['kind'] == 'style']
    edits = []
    appended = []
    for rule in rules:
        raw_pre = text[rule['pre_s']:rule['pre_e']]
        prefix, sel = leading_split(raw_pre)
        if ':hover' not in sel:
            continue
        body = text[rule['body_s']:rule['body_e']]
        inside_hover = 'hover' in rule['parent']
        inside_reduce = 'reduce' in rule['parent']
        parts = split_sel(sel)
        hover_parts = [guard(p) for p in parts if ':hover' in p]
        rest = [p for p in parts if ':hover' not in p]
        twins = []
        if not inside_reduce:
            for p in hover_parts:
                if disabled_scope(p):
                    continue
                b = base(p)
                if b not in active:
                    twins.append(p.replace(':hover', ':active'))
                    active.add(b)
        indent = re.match(r'[ \t]*', sel).group(0)
        body_one = body.strip()
        one_line = '\n' not in body and '\n' not in sel

        def block(selectors):
            joined = (', ' if one_line else ',\n').join(selectors)
            if one_line:
                return f'{joined} {{ {body_one} }}'
            return f'{joined} {{{body}}}'

        if inside_hover:
            new_sel = ', '.join(guard(p) if ':hover' in p else p for p in parts)
            if new_sel != sel.strip():
                edits.append((rule['pre_s'] + len(prefix), rule['pre_e'], new_sel))
            if twins:
                twin = block(twins)
                appended.append(twin if twin.endswith('\n') else twin + '\n')
            continue

        chunks = []
        if prefix.strip():
            chunks.append(prefix.rstrip() + '\n')
        elif prefix:
            chunks.append(prefix)
        if rest:
            chunks.append(indent + block(rest) + '\n')
        if twins:
            chunks.append(indent + block(twins) + '\n')
        hover_block = block(hover_parts)
        if one_line:
            chunks.append(f'{indent}{HOVER_Q} {{ {hover_block} }}\n')
        else:
            chunks.append(f'{indent}{HOVER_Q} {{\n{indent}  {hover_block}\n{indent}}}\n')
        replacement = ''.join(chunks)
        if not replacement.endswith('\n') and text[rule['end']:rule['end'] + 1] == '\n':
            pass
        edits.append((rule['pre_s'], rule['end'], replacement.rstrip('\n')))

    if not edits and not appended:
        return text, active
    out = text
    for start, end, repl in sorted(edits, key=lambda e: e[0], reverse=True):
        out = out[:start] + repl + out[end:]
    if appended:
        if not out.endswith('\n'):
            out += '\n'
        out += '\n'.join(appended)
        if not out.endswith('\n'):
            out += '\n'
    return out, active


def problems(text, path, active_all):
    bad = []
    for rule in scan(mask(text)):
        if rule['kind'] != 'style' or 'body_e' not in rule:
            continue
        sel = leading_split(text[rule['pre_s']:rule['pre_e']])[1]
        for part in split_sel(sel):
            cut = part.find('::')
            if cut != -1 and ':not(' in part[cut:]:
                bad.append(f'{path}: :not() after a pseudo-element: {part[:120]}')
        if ':hover' not in sel:
            continue
        if 'hover' not in rule['parent']:
            bad.append(f'{path}: hover outside @media (hover: hover): {sel.strip()[:120]}')
        for part in split_sel(sel):
            if ':hover' not in part or disabled_scope(part):
                continue
            if not WHERE.search(part) and (':not(:disabled)' not in part or ':not([aria-disabled="true"])' not in part):
                bad.append(f'{path}: hover reaches a disabled control: {part[:120]}')
            if 'reduce' in rule['parent']:
                continue
            if base(part) not in active_all:
                bad.append(f'{path}: hover has no :active pair: {part[:120]}')
    return bad


def load():
    files = sorted(f for f in os.listdir(CSS) if f.endswith('.css'))
    out = []
    for f in files:
        raw = open(os.path.join(CSS, f), 'rb').read()
        nl = '\r\n' if b'\r\n' in raw else '\n'
        out.append((f, raw.decode('utf-8').replace('\r\n', '\n').replace('\r', '\n'), nl))
    return out


def main():
    write = '--write' in sys.argv
    files = load()
    active = set()
    for _, text, _nl in files:
        active |= collect_active(text)
    changed = 0
    if write:
        active = set()
        for _, text, _nl in files:
            active |= collect_active(text)
        new_files = []
        for name, text, nl in files:
            original = text
            text = relocate_nots(text)
            updated, active = transform(text, active)
            new_files.append((name, updated, nl))
            if updated != original:
                changed += 1
                data = updated.replace('\n', nl) if nl != '\n' else updated
                open(os.path.join(CSS, name), 'wb').write(data.encode('utf-8'))
        files = new_files
        active = set()
        for _, text, _nl in files:
            active |= collect_active(text)
    bad = []
    for name, text, _nl in files:
        bad.extend(problems(text, name, active))
    if bad:
        print('FAIL touch-safe hover\n' + '\n'.join(bad[:40]))
        sys.exit(1)
    print(f'touch-safe hover: {len(files)} stylesheets' + (f', {changed} rewritten' if write else ' ok'))


if __name__ == '__main__':
    main()

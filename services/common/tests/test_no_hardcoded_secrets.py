"""Fails if a service falls back to a committed password, token or encryption secret when its environment is empty."""
import hashlib
import os
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SKIP = {'node_modules', 'sample_data_env', '.git', 'dist', '__pycache__', '.local-dev', 'tests', '_to_delete', '.venv', 'venv'}
SECRET_NAME = r'[A-Z_]*(?:PASSWORD|PASSWD|PASS|SECRET|SECRET_KEY|TOKEN|API_KEY)[A-Z_]*'
DEFAULTED = re.compile(r"""os\.(?:getenv|environ\.get)\(\s*['"]""" + SECRET_NAME + r"""['"]\s*,\s*['"][^'"\s]{4,}['"]""")
# sha256 of the database password committed in 2025 (the value itself is never written into the tree)
KNOWN_LEAK_SHA256 = '0cadd38976095708f2cc1c33da126fc553d570b00c732cb093fc500ede66508e'
LITERAL = re.compile(r"""['"]([^'"\s]{8,64})['"]""")
# `parsed.password or 'literal'`-style fallbacks, and passwords baked into Dockerfile ENV lines.
FALLBACK = re.compile(r"""(?i)password[^\n]{0,40}\bor\s+['"][^'"\s]{4,}['"]""")
DOCKER_SECRET = re.compile(r"""^\s*(?:ENV\s+)?[A-Z_]*(?:PASSWORD|PASSWD|SECRET|TOKEN|API_KEY)[A-Z_]*\s*=\s*[^\s\\$"']+""", re.MULTILINE)


def sources():
    for folder, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for name in files:
            if name.endswith('.py') and not name.startswith('test_') and name != 'conftest.py':
                yield Path(folder) / name


class NoCommittedSecrets(unittest.TestCase):
    def test_no_environment_lookup_falls_back_to_a_literal_secret(self):
        hits = []
        for path in sources():
            text = path.read_text(encoding='utf-8', errors='ignore')
            for match in DEFAULTED.finditer(text):
                hits.append(f'{path.relative_to(ROOT)}:{text.count(chr(10), 0, match.start()) + 1}: {match.group(0)[:90]}')
        self.assertEqual(hits, [])

    def test_no_password_fallback_literals_and_no_secrets_in_dockerfiles(self):
        hits = []
        for path in sources():
            text = path.read_text(encoding='utf-8', errors='ignore')
            hits += [f'{path.relative_to(ROOT)}: {m.group(0)[:80]}' for m in FALLBACK.finditer(text)]
        for folder, dirs, files in os.walk(ROOT):
            dirs[:] = [d for d in dirs if d not in SKIP]
            for name in files:
                if name.startswith('Dockerfile'):
                    path = Path(folder) / name
                    text = path.read_text(encoding='utf-8', errors='ignore')
                    hits += [f'{path.relative_to(ROOT)}: {m.group(0).strip()}' for m in DOCKER_SECRET.finditer(text)]
        self.assertEqual(hits, [])

    def test_the_credential_that_was_committed_is_gone_from_the_tree(self):
        leaked = [str(p.relative_to(ROOT)) for p in sources()
                  if any(hashlib.sha256(m.encode()).hexdigest() == KNOWN_LEAK_SHA256 for m in LITERAL.findall(p.read_text(encoding='utf-8', errors='ignore')))]
        self.assertEqual(leaked, [])


if __name__ == '__main__':
    unittest.main()

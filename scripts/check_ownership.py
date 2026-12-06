import yaml
import sys
import os
import subprocess

def main():
    ownership_file = 'contracts/ownership.yaml'
    if not os.path.exists(ownership_file):
        print(f"Ownership YAML {ownership_file} not found.", file=sys.stderr)
        sys.exit(1)

    with open(ownership_file, 'r') as f:
        ownership = yaml.safe_load(f)

    branch_name = subprocess.check_output(['git', 'rev-parse', '--abbrev-ref', 'HEAD']).decode('utf-8').strip()

    wp_id = None
    if branch_name.startswith('wp'):
        parts = branch_name.split('-')
        wp_id = parts[0]

    if not wp_id or wp_id not in ownership:
        print(f"Branch {branch_name} does not map to a recognized WP in ownership.yaml.")
        sys.exit(0)

    allowed_dirs = ownership[wp_id].get('directories', [])

    try:
        changed_files = subprocess.check_output(['git', 'diff', '--name-only', 'main']).decode('utf-8').splitlines()
    except subprocess.CalledProcessError:
        print("Failed to get git diff against main.")
        sys.exit(1)

    violations = []
    for file in changed_files:
        allowed = False
        for d in allowed_dirs:
            if file.startswith(d):
                allowed = True
                break

        if file in ['STATUS.md', 'contracts/ownership.yaml']:
            allowed = True

        if not allowed:
            violations.append(file)

    if violations:
        print(f"Error: WP{wp_id} branch changed files outside its ownership boundaries:", file=sys.stderr)
        for v in violations:
            print(f"  - {v}", file=sys.stderr)
        sys.exit(1)

    print("Ownership check passed.")
    sys.exit(0)

if __name__ == '__main__':
    main()

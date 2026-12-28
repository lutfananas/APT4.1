#!/usr/bin/env python3
"""Pantau run GitHub Actions terbaru (workflow_dispatch) sampai selesai."""
import json
import os
import time
import urllib.request

PAT = os.environ['GH_PAT']
HEADERS = {
    'Authorization': f'Bearer {PAT}',
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
}


def api(path):
    req = urllib.request.Request(f'https://api.github.com/repos/lutfananas/APT4.1/{path}')
    for k, v in HEADERS.items():
        req.add_header(k, v)
    with urllib.request.urlopen(req) as r:
        return json.load(r)


def main():
    deadline = time.time() + 540  # maks 9 menit
    seen = None
    while time.time() < deadline:
        runs = api('actions/runs?per_page=3')['workflow_runs']
        run = next((r for r in runs if r['event'] == 'workflow_dispatch' and r['name'].startswith('Deploy')), runs[0])
        if run['id'] != seen:
            seen = run['id']
            print(f"run {run['id']} | sha {run['head_sha'][:7]} | {run['status']} -> {run['conclusion']}")
        if run['status'] == 'completed':
            jobs = api(f"actions/runs/{run['id']}/jobs")['jobs']
            for j in jobs:
                for s in j.get('steps', []):
                    if s['name'].startswith('Pasang rahasia'):
                        print(f"step '{s['name']}': {s['conclusion']}")
            print('HASIL:', run['conclusion'])
            return 0 if run['conclusion'] == 'success' else 1
        time.sleep(20)
    print('TIMEOUT menunggu deploy')
    return 1


if __name__ == '__main__':
    raise SystemExit(main())

#!/usr/bin/env python3
"""
Records the phrases and the questions: audio/<key>.mp3, and data/audio.js,
the list of the recordings.

  python3 tools/make_audio.py                list what is to be recorded and
                                             what it costs; record nothing
  python3 tools/make_audio.py --spend 0.50   record it, for at most $0.50
  python3 tools/make_audio.py --raw DIR      keep the files as received in DIR

The key is the phrase id, or q-<phrase id> for the question of a phrase.
data/audio.js gives each recording a version, a hash of its model, take and
text, so only new and changed ones are recorded, and the app fetches a
recording again when it has changed. content/audio.txt sets another model, take
or text for a recording that came out wrong.

Uses the ElevenLabs voices through OpenRouter (the key in OPEN_ROUTER_TOKEN),
$0.08 per 1000 characters, and ffmpeg to even out the loudness.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
AUDIO = os.path.join(ROOT, 'audio')
LIST = os.path.join(ROOT, 'data', 'audio.js')
API = 'https://openrouter.ai/api/v1/audio/speech'
MODELS = {'v3': 'elevenlabs/eleven-v3', 'v4': 'elevenlabs/eleven-v4'}
VOICE = 'sarah'
DOLLARS_PER_CHAR = 0.08 / 1000
IPA = re.compile('"/[^/\\s]+/"') # one word, for eleven-v4 only
MARKS = re.compile('[\u064b-\u0652\u0654]') # with the hamze of an ezafe after ه


def read_phrases():
    with open(os.path.join(ROOT, 'data', 'phrases.js'), encoding='utf-8') as f:
        return [json.loads(l.strip().rstrip(',')) for l in f if l.startswith('    {"id"')]


def says(text, phrase):
    """Whether the text is the phrase, but for vowel marks and for spellings
    that are only read otherwise: و (and, or the object marker joined to a
    word) written as a damma on the word before (ایرانُ ترکیه, شِکَرُ), a word
    split after a damma (گُفتُ گوی), and an ezafe after ه written ه‌ی. A word in
    IPA stands for any one word."""
    pattern = r'[^\s.،؟!]+'.join(re.escape(x) for x in IPA.split(text.replace('\u064f\u0651', '\u0651\u064f'))).replace('\u064f\\ ', '\u064f(?: | و |و |)').replace('ه\u200cی', 'ه(?:\u200cی)?')
    return re.fullmatch(MARKS.sub('', pattern), MARKS.sub('', phrase)) is not None


def wanted():
    """key -> (model, take, text) of every recording there should be."""
    texts = {}
    for p in read_phrases():
        texts[p['id']] = p['fa']
        if p.get('question'):
            texts['q-' + p['id']] = p['question']['fa']
    out = {k: ('v3', '1', t) for k, t in texts.items()}
    with open(os.path.join(ROOT, 'content', 'audio.txt'), encoding='utf-8') as f:
        for line in f:
            if not line.strip() or line.startswith('#'):
                continue
            key, model, take, text = [x.strip() for x in line.rstrip('\n').split('|')]
            if key not in texts or model not in MODELS:
                sys.exit('content/audio.txt: ' + line)
            if '/' in text and (model != 'v4' or '/' in IPA.sub('', text)):
                sys.exit(f'content/audio.txt: {key}: IPA is for v4, one word in "/ /"')
            if text and not says(text, texts[key]):
                sys.exit(f'content/audio.txt: {key} says "{text}", the phrase "{texts[key]}"')
            out[key] = (model, take, text or texts[key])
    return out


def version(spec):
    return hashlib.sha1('|'.join(spec).encode()).hexdigest()[:8]


def path(key):
    return os.path.join(AUDIO, key + '.mp3')


def read_list():
    if not os.path.exists(LIST):
        return {}
    with open(LIST, encoding='utf-8') as f:
        return dict(re.findall(r'"([\w-]+)": "(\w+)"', f.read()))


def write_list(done):
    rows = ',\n'.join(f'    "{k}": "{v}"' for k, v in sorted(done.items()))
    with open(LIST, 'w', encoding='utf-8') as f:
        f.write(f"""/*
 * The recordings in audio/ and their versions. Made by tools/make_audio.py:
 * do not edit by hand.
 */
(function (root) {{
  'use strict';
  const AUDIO = {{
{rows}
  }};
  if (typeof module === 'object' && module.exports) module.exports = {{ AUDIO }};
  else root.PERSKI_AUDIO = {{ AUDIO }};
}})(typeof globalThis !== 'undefined' ? globalThis : this);
""")


def fetch(spec):
    model, _, text = spec
    body = {'model': MODELS[model], 'input': text, 'voice': VOICE, 'response_format': 'mp3'}
    if IPA.search(text):
        body['provider'] = {'options': {'elevenlabs': {'language_code': 'fa'}}}
    headers = {'Authorization': 'Bearer ' + os.environ['OPEN_ROUTER_TOKEN'], 'Content-Type': 'application/json'}
    error = None
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API, json.dumps(body).encode(), headers), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            error = f'{e.code} {e.read()[:200]}'
            if e.code not in (429, 500, 502, 503, 504):
                break
        except OSError as e:
            error = repr(e)
        time.sleep(3 * (n + 1))
    raise RuntimeError(error)


def convert(raw, out):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-18:TP=-2', '-ar', '24000', '-ac', '1',
                    '-b:a', '48k', '-map_metadata', '-1', out], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--spend', type=float, default=0)
    ap.add_argument('--raw')
    args = ap.parse_args()
    want = wanted()
    have = read_list()
    done = {k: v for k, v in have.items() if k in want and os.path.exists(path(k))}
    todo = [k for k in want if done.get(k) != version(want[k])]
    cost = sum(len(want[k][2]) for k in todo) * DOLLARS_PER_CHAR
    print(f'{len(want)} recordings, {len(todo)} to make, ${cost:.2f}')
    if not todo and done == have:
        return
    if todo and args.spend < cost:
        sys.exit(f'nothing recorded: allow it with --spend {cost + 0.005:.2f}')
    raw_dir = args.raw or tempfile.mkdtemp()
    os.makedirs(raw_dir, exist_ok=True)
    os.makedirs(AUDIO, exist_ok=True)

    def make(key):
        raw = os.path.join(raw_dir, f'{key}-{version(want[key])}.mp3')
        try:
            if not os.path.exists(raw):
                data = fetch(want[key])
                with open(raw, 'wb') as f:
                    f.write(data)
            convert(raw, path(key))
            return key, None
        except (RuntimeError, subprocess.CalledProcessError) as e:
            return key, e

    failed = 0
    with ThreadPoolExecutor(4) as ex:
        for i, (key, error) in enumerate(ex.map(make, todo)):
            if error:
                failed += 1
                print('failed', key, error)
            else:
                done[key] = version(want[key])
            if i % 100 == 99:
                write_list(done)
                print(i + 1, flush=True)
    for name in os.listdir(AUDIO):
        if name.endswith('.mp3') and name[:-4] not in want:
            os.remove(os.path.join(AUDIO, name))
    write_list(done)
    if failed:
        sys.exit(f'{failed} failed: run it again')


if __name__ == '__main__':
    main()

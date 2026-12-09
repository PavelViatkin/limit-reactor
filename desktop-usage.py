"""Read the cached plan-usage response for Claude Desktop's latest organization."""
import ctypes
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import struct
from datetime import datetime
from email.utils import parsedate_to_datetime


def decode_response(data):
    if data.startswith(b'{'):
        return json.JSONDecoder().raw_decode(data.decode('utf-8', 'replace'))[0]
    if data.startswith(b'\x1f\x8b'):
        import zlib
        return json.loads(zlib.decompressobj(16 + zlib.MAX_WBITS).decompress(data))
    dll = Path(os.environ['ProgramFiles'], 'Git', 'mingw64', 'bin', 'libzstd.dll')
    lib = ctypes.CDLL(str(dll))
    lib.ZSTD_findFrameCompressedSize.restype = ctypes.c_size_t
    lib.ZSTD_decompress.restype = ctypes.c_size_t
    length = lib.ZSTD_findFrameCompressedSize(data, len(data))
    if length > len(data):
        raise ValueError('Incomplete usage response')
    output = ctypes.create_string_buffer(256 * 1024)
    size = lib.ZSTD_decompress(output, len(output), data, length)
    if size > len(output):
        raise ValueError('Invalid usage response')
    return json.loads(output.raw[:size])


def read_entry(profile, key):
    digest = hashlib.sha1(key).digest()[:8][::-1].hex()
    entry = profile / 'Cache' / 'Cache_Data' / (digest + '_0')
    blob = entry.read_bytes()
    if struct.unpack_from('<I', blob, 12)[0] != len(key) or blob[24:24+len(key)] != key:
        return None
    data = blob[24+len(key):]
    payload = decode_response(data)
    date = re.search(rb'\x00date:\s*([^\x00\r\n]+)', data, re.I)
    when = parsedate_to_datetime(date[1].decode()).timestamp() if date else entry.stat().st_mtime
    windows = []
    for field, label in [('five_hour', '5 ч'), ('seven_day', '7 дней')]:
        w = payload.get(field) or {}
        used = w.get('utilization')
        if isinstance(used, (int, float)) and 0 <= used <= 100 and w.get('resets_at'):
            reset = datetime.fromisoformat(w['resets_at'].replace('Z', '+00:00')).timestamp()
            windows.append(dict(label=label, used=used, reset=int(reset)))
    if windows:
        return dict(time=int(when*1000), windows=windows)


def latest():
    readings = []
    root = Path(os.environ['LOCALAPPDATA'], 'Claude-Data')
    for history in root.glob('*/plan-usage-history.json'):
        try:
            sample = max(json.loads(history.read_bytes())['samples'], key=lambda s: s['t'])
            org = sample['org']
            if not re.fullmatch(r'[0-9a-fA-F-]{36}', org):
                continue
        except (OSError, ValueError, KeyError):
            continue
        for query in ('?via=plan', '?skip_spend=1', ''):
            key = ('1/0/https://claude.ai/api/organizations/' + org + '/usage' + query).encode()
            try:
                reading = read_entry(history.parent, key)
                if reading:
                    readings.append(reading)
            except (OSError, ValueError, struct.error):
                continue
    return max(readings, key=lambda r: r['time'], default=None)


if __name__ == '__main__':
    print(json.dumps(latest()))

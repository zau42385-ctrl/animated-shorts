#!/usr/bin/env python3
"""Splice freshly rendered windows into an existing film without re-encoding.

argv[1] = "a1-b1,a2-b2,..." (windows, ascending)
argv[2] = total frames of the film

Every window must end one frame before a keyframe of the base film, so the
piece that follows it starts exactly on a keyframe and concat -c copy is exact.
"""
import subprocess, sys, os, glob

def sh(cmd):
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout

def frames(path):
    return int(sh(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames",
                   "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", path]).strip().rstrip(","))

def cut(src, dst, start, count):
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]
    if start > 0:
        cmd += ["-ss", f"{start/30:.6f}"]
    cmd += ["-i", src, "-frames:v", str(count), "-c", "copy", "-an", dst]
    subprocess.run(cmd, check=True)

ranges = [tuple(int(x) for x in p.split("-")) for p in sys.argv[1].split(",")]
total = int(sys.argv[2])
segs = {}
for f in glob.glob("segs/seg-*.mp4"):
    segs[int(os.path.basename(f).split("-")[1].split(".")[0])] = f

base_frames = frames("base.mp4")
print(f"base frames={base_frames} expected={total}")
assert base_frames == total, "base film frame count does not match total_frames"

pieces, cursor, i = [], 0, 0
for a, b in sorted(ranges):
    seg = segs[i]
    n = frames(seg)
    assert n == b - a + 1, f"{seg} has {n} frames, expected {b-a+1}"
    if a > cursor:
        p = f"piece_{len(pieces):02d}.mp4"
        cut("base.mp4", p, cursor, a - cursor)
        pieces.append(p)
        print(f"head {cursor}-{a-1} ({a-cursor}f)")
    pieces.append(seg)
    print(f"new  {a}-{b} ({n}f)")
    cursor, i = b + 1, i + 1
if cursor < total:
    p = f"piece_{len(pieces):02d}.mp4"
    cut("base.mp4", p, cursor, total - cursor)
    pieces.append(p)
    print(f"tail {cursor}-{total-1} ({total-cursor}f)")

with open("concat.txt", "w") as fh:
    for p in pieces:
        fh.write("file '%s'\n" % os.path.abspath(p))
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0",
                "-i", "concat.txt", "-c", "copy", "-an", "video_only.mp4"], check=True)
# audio: stream-copied from the base film, never re-encoded
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                "-i", "video_only.mp4", "-i", "base.mp4",
                "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", "-movflags", "+faststart",
                "film.mp4"], check=True)
got = frames("film.mp4")
print(f"result frames={got} expected={total}")
assert got == total, "result frame count mismatch"

"""Tao Flower_Animator.jsx (chi ky tu ASCII) tu src/Flower_Animator.src.jsx."""
import re, unicodedata, pathlib
here = pathlib.Path(__file__).parent
s = unicodedata.normalize("NFC", (here / "src/Flower_Animator.src.jsx").read_text("utf-8-sig"))
# chuoi, regex don gian va comment; chi chuoi moi duoc ma hoa \uXXXX, comment thi bo dau
tok = re.compile(r'"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'|//[^\n]*|/\*.*?\*/', re.S)
def plain(t):
    t = t.replace("\u0111", "d").replace("\u0110", "D")
    return unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode()
def fix(m):
    t = m.group(0)
    if t[0] == "/":
        return plain(t)
    return "".join(c if ord(c) < 128 else "\\u%04x" % ord(c) for c in t)
out = tok.sub(fix, s)
out.encode("ascii")  # bao loi neu con ky tu la ngoai chuoi
assert out.rstrip().endswith("// END_OF_FLOWER_ANIMATOR")
(here / "Flower_Animator.jsx").write_bytes(out.encode("ascii"))
print("OK", re.search(r'var VERSION = "([^"]+)"', out).group(1), len(out), "bytes")

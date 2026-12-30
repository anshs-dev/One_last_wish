import base64
from pathlib import Path

Path("src/assets").mkdir(parents=True, exist_ok=True)
raw = Path("public/assets/heart-hands.bin").read_bytes()
b64 = base64.b64encode(raw).decode("ascii")
Path("src/assets/heartHandsPack.js").write_text(
    "// Auto-generated compact lazy chunk for heart-hands.bin\n"
    f'export const HEART_HANDS_B64 = "{b64}";\n'
)
print(f"Packed {len(raw)/1024:.1f} KB -> {len(b64)/1024:.1f} KB base64 JS module")

from pathlib import Path
from shutil import copytree
from subprocess import run
import sys
base=Path(__file__).resolve().parent
out=base/'V5-recovery'
if out.exists(): raise SystemExit("Move the previous V5-recovery folder first.")
copytree(base/'rollback',out)
copytree(base/'web-assets',out/'web-assets')
run([sys.executable,'build.py'],check=True,cwd=out)
print(out/'Apex-Fire-V5-Frostline.html')

from pathlib import Path
import subprocess,re
html=Path('Apex-Fire-V5-Frostline.html').read_text()
js=html.split('<script type="module">')[1].split('</script>')[0]
assert '/web-assets/' not in html
r=subprocess.run(['node','--input-type=module','--check'],input=js,text=True,capture_output=True)
assert not r.returncode,r.stderr[-350:]
print('Module parses. Embedded files:',html.count(';base64,'))

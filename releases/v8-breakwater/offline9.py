"""Pack the independent Rift shell only in the downloadable edition."""
from pathlib import Path as P
import base64, re
def bundle9(source, asset):
    # Relative queries reload the same local HTML. The second game starts alone,
    # so the lobby never holds a second WebGL context on mobile.
    rift = P('monster-rift.html').read_text().replace('href="/"','href="?lobby=1"')
    code = P('web-assets/monster-rift.mjs').read_text()
    assert '</script' not in code
    rift = rift.replace('<script type="module" src="/web-assets/monster-rift.mjs"></script>', '<script type="module">'+code+'</script>')
    rift = re.sub(r'/web-assets/[\w.-]+',asset,rift)
    data = base64.b64encode(rift.encode()).decode('ascii')
    target = 'https://apex-fire-v2.vercel.app/monster-rift.html'
    assert source.count(target)==2
    html = re.sub(r'/web-assets/[\w.-]+',asset,source.replace(target,'?rift=1'))
    head,body = html.split('<script type="module">',1)
    script,tail = body.split('</script>',1)
    switch = """if(location.protocol==='file:' && new URLSearchParams(location.search).has('rift')){
        const bytes=Uint8Array.from(atob('"""+data+"""'),c=>c.charCodeAt(0))
        const next=new TextDecoder().decode(bytes)
        document.open();document.write(next);document.close()
    }else{
"""
    return head+'<script type="module">'+switch+script+'\n}</script>'+tail

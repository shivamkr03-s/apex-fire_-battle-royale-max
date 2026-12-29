from pathlib import Path

def upgradeCS87(s):
    # patch8 already replaces the online arena component with room8.js.
    before='e.phase===`buy`&&!a&&Q.jsxs(`div`,{className:`round-buy-shell'
    after=',Q.jsxs(`div`,{className:`hud-bottom absolute bottom-0'
    assert s.count(before)==1
    i=s.index(before)
    j=s.index(after,i)
    s=s[:i]+'e.phase===`buy`&&!a&&csShop87Local(e,t,S)'+s[j:]
    old="g.buy>0&&H('div',{className:'buy8'},H('b',{},'₹ '+me.cash),Object.entries(shop8).map(([item,[label,cost]])=>B(label+' · '+cost,()=>N('buy',{item}),'',!!(cost>me.cash||item==='vest'&&me.vest||item==='rifle'&&me.rifle),{key:item})))"
    assert s.count(old)==1
    s=s.replace(old,"g.buy>0&&csShop87Online(g,me,k,N,shop8)")
    # Never charge for duplicates or full supplies, including quick repeat taps.
    old='buyCsItem(e,t){if(this.phase!==`buy`)return!1;'
    assert s.count(old)==1
    s=s.replace(old,old+'if(e===`weapon`&&this.player.slots.some(slot=>slot?.id===t)||e===`vest`&&this.player.vestLevel>=3&&this.player.helmetLevel>=3&&this.player.armor>=200||e===`gloo`&&this.player.glooWalls>=5||e===`medkit`&&this.player.medkits>=5)return!1;')
    return Path('csShop87.js').read_text()+'\n'+s

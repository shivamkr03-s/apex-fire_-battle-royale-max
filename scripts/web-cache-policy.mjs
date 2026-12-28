// Only assets whose URL includes their SHA256 prefix are safe to cache
// indefinitely. HTML, release metadata and the fixed-name license stay fresh.
export const immutableSource = '/web-assets/:file([a-zA-Z0-9_-]+-[a-f0-9]{16}\\.[a-zA-Z0-9]+)';
export const freshPaths = ['/', '/index.html', '/manifest.json', '/ASSET_CREDITS.md', '/web-assets/field-operator-MIT.txt'];
const headers=(source,value)=>({source,headers:[{key:'Cache-Control',value}]});
export function webCacheConfig(){
 return {headers:[headers(immutableSource,'public, max-age=31536000, immutable'),...freshPaths.map(p=>headers(p,'no-cache'))]};
}

// Windows only. Start a browser after our own server is listening.
import {spawn} from 'node:child_process'
import {server} from './start.mjs'
function openPage() {
 if(process.platform!=='win32')return
 const open=spawn('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:3077/'],{windowsHide:true,detached:true,stdio:'ignore'})
 open.on('error',()=>console.log('Open http://127.0.0.1:3077/ in a browser.'))
 open.unref()
}
if(server.listening)openPage()
else server.once('listening',openPage)

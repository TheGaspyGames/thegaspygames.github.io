/**
 * Optional Discord profile service for Oracle (Node.js >=22, no dependencies).
 * Use a dedicated bot token stored ONLY on Oracle, never a personal Discord token.
 * Configure DISCORD_USER_ID, DISCORD_BOT_TOKEN, optionally PORT (default 8787).
 * Bind to loopback and expose /profile through an existing HTTPS reverse proxy.
 * Set the HTTPS endpoint in index.html's discord-profile-endpoint meta tag.
 * No visitor login, no guild list, no presence, no messages, no user tracking.
 */
import http from 'node:http';
import { pathToFileURL } from 'node:url';

export function createProfileServer({userId, token, origin='https://thegaspygames.github.io', fetchImpl=fetch, now=Date.now}){
  if(!/^\d{17,20}$/.test(userId||'') || !token) throw new Error('Configure DISCORD_USER_ID and DISCORD_BOT_TOKEN');
  let cache=null, inFlight=null, retryAt=0;
  const cacheMs=10_000, staleMs=24*60*60*1000;
  async function refresh(){
    if(cache && now()-cache.at<cacheMs) return cache.value;
    if(inFlight) return inFlight;
    if(now()<retryAt) return cache && now()-cache.at<staleMs ? cache.value : null;
    inFlight=(async()=>{
      try{
        const response=await fetchImpl('https://discord.com/api/v10/users/'+userId,{
          headers:{Authorization:'Bot '+token},
          redirect:'error',signal:AbortSignal.timeout(5000)
        });
        if(!response.ok) throw new Error('Discord unavailable');
        const u=await response.json();
        if(u.id!==userId || typeof u.username!=='string' || !u.username || u.username.length>80) throw new Error('Invalid profile');
        const validAvatar=typeof u.avatar==='string' && /^(?:a_)?[0-9a-f]{32}$/.test(u.avatar);
        const value={username:u.username,displayName:typeof u.global_name==='string' && u.global_name.length<=80 && u.global_name.trim()?u.global_name:u.username,
          avatarUrl:validAvatar?'https://cdn.discordapp.com/avatars/'+userId+'/'+u.avatar+(u.avatar.startsWith('a_')?'.gif':'.webp')+'?size=128':null};
        cache={at:now(),value};
        return value;
      }catch{
        retryAt=now()+60_000;
        return cache && now()-cache.at<staleMs ? cache.value:null;
      }finally{inFlight=null;}
    })();
    return inFlight;
  }
  return http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Vary','Origin');
    if(req.headers.origin===origin) res.setHeader('Access-Control-Allow-Origin',origin);
    if(req.headers.origin && req.headers.origin!==origin){res.writeHead(403);return res.end('{"error":"forbidden"}');}
    if(req.url!=='/profile'){res.writeHead(404);return res.end('{"error":"not found"}');}
    if(req.method!=='GET'){res.setHeader('Allow','GET');res.writeHead(405);return res.end('{"error":"method not allowed"}');}
    const profile=await refresh();
    if(!profile){res.setHeader('Cache-Control','no-store');res.writeHead(503);return res.end('{"error":"profile unavailable"}');}
    res.setHeader('Cache-Control','no-store');
    return res.end(JSON.stringify(profile));
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.PORT||8787);
  if(!Number.isInteger(port)||port<1024||port>65535) throw new Error('Invalid PORT');
  const server=createProfileServer({userId:process.env.DISCORD_USER_ID,token:process.env.DISCORD_BOT_TOKEN});
  server.listen(port,'127.0.0.1',()=>console.log('Profile service listening on loopback:'+port));
}

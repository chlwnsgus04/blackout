// 설치와 오프라인 실행, 새 내용이 올라오면 지도 화면에서 자동으로 새로고침
{if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');navigator.storage?.persist?.();
let v,due=false;const check=async()=>{try{const n=(await(await fetch('version.json',{cache:'no-store'})).json()).v;if(v&&n!==v)due=true;v=v||n}catch{}if(due&&document.getElementById('battle').hidden&&document.getElementById('story').hidden)location.reload()};
check();setInterval(check,60000);document.addEventListener('visibilitychange',()=>document.hidden||check())}

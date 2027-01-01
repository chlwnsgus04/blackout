// 앱으로 설치, 전체 화면. Claude 데스크톱 앱과 일반 브라우저(독립 웹앱) 둘 다 지원합니다.
{
  const btn = document.getElementById('inst'), full = document.getElementById('full');
  function icon(n) { // 안전모와 안테나
    const k = document.createElement('canvas'); k.width = k.height = n; const g = k.getContext('2d'); g.scale(n / 256, n / 256);
    let l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#16211e'); l.addColorStop(1, '#6f8a80'); g.fillStyle = l; g.fillRect(0, 0, 256, 256);
    Engine.lattice(g, 128, 236, 176, 62, '#101715', 7); g.fillStyle = '#e8472f'; g.beginPath(); g.arc(128, 36, 11, 0, 7); g.fill();
    l = g.createLinearGradient(50, 110, 206, 190); l.addColorStop(0, '#9a7526'); l.addColorStop(1, '#f2d684'); g.fillStyle = l; g.beginPath(); g.moveTo(54, 186); g.bezierCurveTo(50, 92, 190, 88, 196, 178); g.lineTo(226, 186); g.lineTo(222, 200); g.lineTo(52, 198); g.fill();
    g.fillStyle = '#1b211f'; g.fillRect(170, 138, 30, 32); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(194, 154, 12, 0, 7); g.fill(); return k.toDataURL('image/png');
  }
  window.__icon = icon;
  const offer = (text, go) => { btn.textContent = text; btn.hidden = false; btn.onclick = go; };
  let ask; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; offer('앱으로 설치', async () => { btn.hidden = true; await ask.prompt(); }); }); addEventListener('appinstalled', () => btn.hidden = true);
  (async () => { try { const d = await window.claude?.use?.('desktop'); if (!d) return; d.app?.dock.setIcon(icon(256)).catch(() => { }); if (d.fs) return; const show = s => { if (s === 'available') offer('앱으로 설치', () => d.install.request().then(show, () => { })); else if (s === 'installed' && d.install.open) offer('설치된 앱 열기', () => d.install.open().catch(() => { })); else if (s === 'unavailable') btn.hidden = true; }; show(await d.install.state()); } catch { } })();
  if (!document.fullscreenEnabled) full.hidden = true;
  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { });
  full.onclick = toggle; document.addEventListener('fullscreenchange', () => full.textContent = document.fullscreenElement ? '창으로' : '전체 화면');
}

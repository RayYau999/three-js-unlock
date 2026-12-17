import './style.css';

try {
  const elevator = JSON.parse(localStorage.getItem('last-elevator-save-v1'));
  const temple = JSON.parse(localStorage.getItem('tidal-crown-save-v1'));
  if (elevator?.escaped) document.querySelector('#elevator-link').textContent = '已脫出 · 查看結局 →';
  else if (elevator && Object.values(elevator).some(Boolean)) document.querySelector('#elevator-link').textContent = '繼續調查 →';
  if (temple?.step === 8) document.querySelector('#temple-link').textContent = '已脫出 · 查看結局 →';
  else if (temple?.step > 0) document.querySelector('#temple-link').textContent = `繼續探險 · 第 ${temple.step + 1} 步 →`;
  const library = JSON.parse(localStorage.getItem('closed-library-save-v2'));
  if (library?.escaped) document.querySelector('#library-link').textContent = '已脫出 · 查看結局 →';
  else if (library?.photo || library?.cardA || library?.room) document.querySelector('#library-link').textContent = '繼續探索 →';
} catch {
  // The stories can still be opened when browser storage is unavailable.
}

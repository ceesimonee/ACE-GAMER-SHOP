import { useState } from 'react';
import { Check } from 'lucide-react';
import { tierName } from '../lib/catalog.js';

export default function GameCard({ game, selected, disabled = false, onClick }) {
  const [badImage, setBadImage] = useState(false);
  return <button className={`game-card ${selected ? 'picked' : ''}`} onClick={onClick} disabled={disabled} aria-pressed={selected} title={disabled ? 'Syncing live game data — selection will be available shortly.' : undefined}>
    <span className="corner tl"/><span className="corner br"/>
    <div className="cover">
      {game.image_url && !badImage
        ? <img src={game.image_url} alt={`${game.name} cover`} loading="lazy" decoding="async" onError={() => setBadImage(true)}/>
        : <div className="cover-art"><span className="cover-symbol">{game.is_hv ? '⚡' : '✦'}</span><span className="cover-initial">{game.name.slice(0, 1)}</span><small>AGS / GAME DATA</small></div>}
      {game.is_new && <span className="new-ribbon">NEW</span>}
      <span className={`tier tier-${game.tier}`}>{tierName(game.tier)}</span>
      {selected && <span className="picked-mark"><Check size={15}/></span>}
    </div>
    <span className="game-meta"><b>{game.name}</b><small>{Number(game.size_gb).toFixed(Number(game.size_gb) % 1 ? 1 : 0)} GB <i>•</i> {game.category}</small></span>
  </button>;
}

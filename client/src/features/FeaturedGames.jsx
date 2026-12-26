import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { tierName } from '../lib/catalog.js';

export default function FeaturedGames({ games, selected, onToggleGame }) {
  const featured = useMemo(() => {
    const releases = games.filter(game => game.is_new && game.image_url);
    const withArtwork = games.filter(game => game.image_url);
    return (releases.length ? releases : withArtwork).slice(0, 12);
  }, [games]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (featured.length < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => setActiveIndex(index => (index + 1) % featured.length), 6500);
    return () => window.clearInterval(timer);
  }, [featured.length, paused]);

  if (!featured.length) return null;

  const activeGame = featured[activeIndex] || featured[0];
  const move = direction => setActiveIndex(index => (index + direction + featured.length) % featured.length);

  return <section className="featured-games" aria-label="Featured games" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
    <div className="featured-hero" key={activeGame.id}>
      {activeGame.image_url && <img className="featured-hero-image" src={activeGame.image_url} alt="" fetchPriority="high" onError={event => { event.currentTarget.style.display = 'none'; }}/>} 
      <div className="featured-hero-shade"/>
      <div className="featured-copy">
        <div className="featured-eyebrow">FEATURED / {activeGame.is_new ? 'NEW RELEASE' : 'PLAYER PICK'}</div>
        <h2>{activeGame.name}</h2>
        <div className="featured-badges"><span>PC</span><span>{activeGame.category || 'Game'}</span><span>{Number(activeGame.size_gb || 0)} GB</span><span>{tierName(activeGame.tier)}</span></div>
        <p>{activeGame.description || `Add ${activeGame.name} to your custom game drive.`}</p>
        <button className={`featured-add ${selected.includes(activeGame.id) ? 'is-added' : ''}`} onClick={() => onToggleGame(activeGame)}>
          {selected.includes(activeGame.id) ? <Check size={16}/> : <Plus size={16}/>} {selected.includes(activeGame.id) ? 'ADDED TO BUILD' : 'ADD TO BUILD'}
        </button>
      </div>
      <div className="featured-controls">
        <div className="featured-dots" aria-label="Choose featured game">{featured.map((game, index) => <button key={game.id} className={index === activeIndex ? 'active' : ''} aria-label={`Show ${game.name}`} aria-current={index === activeIndex ? 'true' : undefined} onClick={() => setActiveIndex(index)}/>)}</div>
        <button className="featured-arrow" onClick={() => move(-1)} aria-label="Previous featured game"><ChevronLeft size={18}/></button>
        <button className="featured-arrow" onClick={() => move(1)} aria-label="Next featured game"><ChevronRight size={18}/></button>
      </div>
    </div>
    <div className="featured-rail-head"><b>🔥 NEW RELEASES</b><span>Tap a card to feature it · Add directly to your build</span></div>
    <div className="featured-rail" aria-label="New release games">{featured.map((game, index) => <article className={`featured-tile ${index === activeIndex ? 'active' : ''}`} key={game.id}>
      <button className="featured-tile-pick" onClick={() => setActiveIndex(index)} aria-label={`Feature ${game.name}`}>
        {game.image_url && <img src={game.image_url} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }}/>}<span className="featured-tile-info"><b>{game.name}</b><small>{game.size_gb} GB · {tierName(game.tier)}</small></span>
      </button>
      <button className={`featured-tile-add ${selected.includes(game.id) ? 'is-added' : ''}`} onClick={() => onToggleGame(game)} aria-label={`${selected.includes(game.id) ? 'Remove' : 'Add'} ${game.name} ${selected.includes(game.id) ? 'from' : 'to'} build`}>
        {selected.includes(game.id) ? <Check size={12}/> : <Plus size={12}/>} {selected.includes(game.id) ? 'ADDED' : 'ADD'}
      </button>
    </article>)}</div>
  </section>;
}

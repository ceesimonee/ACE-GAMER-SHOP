import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { tierName } from '../lib/catalog.js';
import './FeaturedGames.css';

// Curated customer-favorite titles shown in the portrait carousel.
// Aliases map the requested display names to the exact catalog records.
const TOP_PICK_DEFINITIONS = [
  { title: 'RESIDENT EVIL REQUIEM', size: '76.1 GB', aliases: ['RESIDENT EVIL REQUIEM'] },
  { title: 'GTAV', size: '122 GB', aliases: ['GTA 5 LEGACY', 'GTAV', 'GRAND THEFT AUTO V'] },
  { title: 'BLACK MYTH WUKONG', size: '140 GB', aliases: ['BLACK MYTH WUKONG'] },
  { title: 'GOD OF WAR 2018', size: '64.5 GB', aliases: ['GOD OF WAR 2018'] },
  { title: 'RED DEAD REDEMPTION 2', size: '117 GB', aliases: ['RED DEAD REDEMPTION 2'] },
  { title: 'BATTLEFIELD 6', size: '102 GB', aliases: ['BATTLEFIELD 6'] },
  { title: 'CALL OF DUTY MODERN WARFARE 2019', size: '217 GB', aliases: ['COD MODERN WARFARE 2019', 'CALL OF DUTY MODERN WARFARE 2019'] },
  { title: 'CYBERFUNK 2077', size: '152 GB', aliases: ['CYBERFUNK 2077 ULTIMATE EDITION', 'CYBERFUNK 2077'] },
  { title: 'ELDEN RING', size: '50.6 GB', aliases: ['ELDEN RING'] },
  { title: 'GHOST OF TSUSHIMA', size: '65.1 GB', aliases: ['GHOST OF TSUSHIMA DIRECTORS CUT', 'GHOST OF TSUSHIMA'] },
];

function normalizeTitle(value) {
  return String(value || '').toLocaleUpperCase().replace(/[^A-Z0-9]/g, '');
}

function resolveTopPicks(games) {
  return TOP_PICK_DEFINITIONS.map((definition, rank) => {
    const aliases = definition.aliases.map(normalizeTitle);
    const game = games.find(item => aliases.includes(normalizeTitle(item.name)));
    return game ? { game, rank: rank + 1, title: definition.title, size: definition.size } : null;
  }).filter(Boolean);
}

function descriptionFor(game) {
  if (game.description?.trim()) return game.description.trim();
  const category = String(game.category || '').toLocaleLowerCase();
  if (category.includes('fps') || category.includes('shoot')) return 'Jump into fast-paced firefights, sharpen your aim, and take on intense combat missions.';
  if (category.includes('fight') || category.includes('anime')) return 'Choose your fighter, master powerful moves, and battle through high-energy matchups.';
  if (category.includes('horror') || category.includes('survival')) return 'Explore dangerous places, manage your resources, and do what it takes to survive.';
  if (category.includes('open world')) return 'Explore a world at your own pace, discover new places, and take on missions along the way.';
  if (category.includes('rpg') || category.includes('jrpg')) return 'Build your skills, grow your party, and set out on a story-driven role-playing adventure.';
  if (category.includes('racing')) return 'Choose your ride, master each course, and race for the finish line.';
  if (category.includes('sports')) return 'Take to the field or court and compete through matches, seasons, and challenges.';
  if (category.includes('strategy') || category.includes('simulation')) return 'Plan your next move, manage your resources, and shape the outcome of each challenge.';
  if (category.includes('co-op') || category.includes('players')) return 'Team up for shared challenges and enjoy the adventure together.';
  return 'Explore new places, take on challenging missions, and enjoy an action-packed adventure.';
}

function shuffledGames(games) {
  const shuffled = [...games];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
}

function nextIndexWithDifferentGame(games, start, forbiddenId) {
  if (!games.length) return 0;
  let index = start % games.length;
  for (let attempts = 0; attempts < games.length && games[index]?.game?.id === forbiddenId; attempts += 1) {
    index = (index + 1) % games.length;
  }
  return index;
}

export default function FeaturedGames({ games, selected, onToggleGame }) {
  const featured = useMemo(() => shuffledGames(games), [games]);
  const railSequence = useMemo(() => resolveTopPicks(games), [games]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [railIndex, setRailIndex] = useState(0);
  const newReleases = useMemo(() => games.filter(game => game.is_new).slice().sort((a, b) => String(b.release_date || b.created_at || '').localeCompare(String(a.release_date || a.created_at || ''))), [games]);
  const [newReleaseIndex, setNewReleaseIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const heroGameId = featured[heroIndex]?.id;
  const heroGameIdRef = useRef(heroGameId);
  const railRef = useRef(null);
  const newReleaseRailRef = useRef(null);
  heroGameIdRef.current = heroGameId;

  useEffect(() => {
    if (featured.length < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => setHeroIndex(index => (index + 1) % featured.length), 7800);
    return () => window.clearInterval(timer);
  }, [featured.length, paused]);

  useEffect(() => {
    if (railSequence.length) setRailIndex(index => index % railSequence.length);
  }, [railSequence.length]);

  useEffect(() => {
    if (railSequence.length < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => setRailIndex(index => {
      return nextIndexWithDifferentGame(railSequence, (index + 1) % railSequence.length, heroGameIdRef.current);
    }), 5100);
    return () => window.clearInterval(timer);
  }, [railSequence.length, paused]);



  useEffect(() => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    const centerActiveCard = rail => {
      const activeCard = rail?.querySelector('.featured-tile.active');
      if (!rail || !activeCard) return;

      // Measure both elements in the same viewport coordinate space. This avoids
      // offsetParent differences and keeps the selected card in the true center.
      const railBounds = rail.getBoundingClientRect();
      const cardBounds = activeCard.getBoundingClientRect();
      const railCenter = railBounds.left + (rail.clientWidth / 2);
      const cardCenter = cardBounds.left + (cardBounds.width / 2);
      const nextLeft = rail.scrollLeft + cardCenter - railCenter;
      rail.scrollTo({ left: Math.max(0, nextLeft), behavior });
    };

    const centerBothRails = () => {
      centerActiveCard(railRef.current);
      centerActiveCard(newReleaseRailRef.current);
    };

    // Center immediately, then once more after the active-card width transition
    // finishes so the growing/shrinking card cannot leave the carousel off-center.
    const frame = window.requestAnimationFrame(centerBothRails);
    const settleTimer = window.setTimeout(centerBothRails, 460);
    const handleResize = () => window.requestAnimationFrame(centerBothRails);
    window.addEventListener('resize', handleResize);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', handleResize);
    };
  }, [railIndex, newReleaseIndex, heroGameId, railSequence.length, newReleases.length]);

  if (!featured.length) return null;

  const activeGame = featured[heroIndex] || featured[0];
  const displayRailIndex = railIndex;
  const move = direction => setHeroIndex(index => (index + direction + featured.length) % featured.length);
  const moveRailTo = index => setRailIndex(index);
  const moveHeroTo = index => setHeroIndex(index);
  const safeRailIndex = index => index;
  const dotCount = Math.min(9, featured.length);
  const dotStart = Math.max(0, Math.min(heroIndex - Math.floor(dotCount / 2), featured.length - dotCount));
  const railCount = Math.min(10, railSequence.length);
  // Rotate the Top 10 sequence around the selected rank so the active card
  // always has neighboring cards on both sides. Rank #1 therefore starts in
  // the center instead of at the left edge, without changing the carousel UI.
  const railCenterOffset = Math.floor((railCount - 1) / 2);
  const railStart = railCount ? (displayRailIndex - railCenterOffset + railSequence.length) % railSequence.length : 0;
  const railGames = Array.from({ length: railCount }, (_, offset) => {
    const index = (railStart + offset) % railSequence.length;
    return { pick: railSequence[index], index };
  });
  // Apply the same circular ordering to New Releases: the selected release
  // is placed in the middle, with the remaining releases distributed on both
  // sides. The original index is retained so selection state stays correct.
  const newReleaseCenterOffset = Math.floor((newReleases.length - 1) / 2);
  const newReleaseStart = newReleases.length
    ? (newReleaseIndex - newReleaseCenterOffset + newReleases.length) % newReleases.length
    : 0;
  const newReleaseRailGames = Array.from({ length: newReleases.length }, (_, offset) => {
    const index = (newReleaseStart + offset) % newReleases.length;
    return { game: newReleases[index], index };
  });

  return <section className="featured-games" aria-label="Featured games" onFocusCapture={() => setPaused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
    <div className="featured-hero" key={activeGame.id}>
      {(activeGame.landscape_image_url || activeGame.image_url) && <img className="featured-hero-image" src={activeGame.landscape_image_url || activeGame.image_url} alt="" fetchPriority="high" onError={event => { event.currentTarget.style.display = 'none'; }}/>} 
      <div className="featured-hero-shade"/>
      <div className="featured-copy">
        <div className="featured-eyebrow">FEATURED / {activeGame.is_new ? 'NEW RELEASE' : 'PLAYER PICK'}</div>
        <h2>{activeGame.name}</h2>
        <div className="featured-badges"><span>PC</span><span>{activeGame.category || 'Game'}</span><span>{Number(activeGame.size_gb || 0)} GB</span><span>{tierName(activeGame.tier)}</span></div>
        <p>{descriptionFor(activeGame)}</p>
        <button className={`featured-add ${selected.includes(activeGame.id) ? 'is-added' : ''}`} onClick={() => onToggleGame(activeGame)}>
          {selected.includes(activeGame.id) ? <Check size={16}/> : <Plus size={16}/>} {selected.includes(activeGame.id) ? 'ADDED TO BUILD' : 'ADD TO BUILD'}
        </button>
      </div>
      <div className="featured-controls">
        <div className="featured-dots" aria-label={`Featured game ${heroIndex + 1} of ${featured.length}`}>{Array.from({ length: dotCount }, (_, offset) => {
          const index = dotStart + offset;
          const game = featured[index];
          return <button key={game.id} className={index === heroIndex ? 'active' : ''} aria-label={`Show ${game.name}`} aria-current={index === heroIndex ? 'true' : undefined} onClick={() => moveHeroTo(index)}/>;
        })}</div>
        <button className="featured-arrow" onClick={() => move(-1)} aria-label="Previous featured game"><ChevronLeft size={18}/></button>
        <button className="featured-arrow" onClick={() => move(1)} aria-label="Next featured game"><ChevronRight size={18}/></button>
      </div>
    </div>
    <div className="featured-rail-head"><b>TOP 10 MOST PICKED</b></div>
    <div className="featured-rail" ref={railRef} aria-label="Top 10 most picked games carousel">{railGames.map(({ pick, index }) => { const game = pick.game; return <article className={`featured-tile ${index === displayRailIndex ? 'active' : ''}`} key={game.id}>
      <button className="featured-tile-pick" onClick={() => moveRailTo(safeRailIndex(index, activeGame.id))} aria-label={`Feature ${pick.title} in the top ten carousel`}><span className="featured-rank">#{pick.rank}</span>
        {game.image_url && <img src={game.image_url} alt={`${game.name} cover`} loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }}/>}<span className="featured-tile-info"><b>{pick.title}</b><small>{pick.size} · {tierName(game.tier)}</small></span>
      </button>
      <button className={`featured-tile-add ${selected.includes(game.id) ? 'is-added' : ''}`} onClick={() => onToggleGame(game)} aria-label={`${selected.includes(game.id) ? 'Remove' : 'Add'} ${game.name} ${selected.includes(game.id) ? 'from' : 'to'} build`}>
        {selected.includes(game.id) ? <Check size={12}/> : <Plus size={12}/>} {selected.includes(game.id) ? 'ADDED' : 'ADD'}
      </button>
    </article>; })}</div>
    {newReleases.length > 0 && <>
      <div className="featured-rail-head new-release-rail-head"><b>NEW RELEASES</b><span>({newReleases.length})</span></div>
      <div className="featured-rail new-release-rail" ref={newReleaseRailRef} aria-label="New releases games carousel">{newReleaseRailGames.map(({ game, index }) => <article className={`featured-tile ${index === newReleaseIndex ? 'active' : ''}`} key={game.id}>
        <button className="featured-tile-pick" onClick={() => setNewReleaseIndex(index)} aria-label={`Select ${game.name} from new releases`}><span className="featured-new-badge">NEW</span>
          {game.image_url && <img src={game.image_url} alt={`${game.name} cover`} loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }}/>}<span className="featured-tile-info"><b>{game.name}</b><small>{Number(game.size_gb || 0)} GB · {tierName(game.tier)}</small></span>
        </button>
        <button className={`featured-tile-add ${selected.includes(game.id) ? 'is-added' : ''}`} onClick={() => onToggleGame(game)} aria-label={`${selected.includes(game.id) ? 'Remove' : 'Add'} ${game.name} ${selected.includes(game.id) ? 'from' : 'to'} build`}>
          {selected.includes(game.id) ? <Check size={12}/> : <Plus size={12}/>} {selected.includes(game.id) ? 'ADDED' : 'ADD'}
        </button>
      </article>)}</div>
    </>}
  </section>;
}

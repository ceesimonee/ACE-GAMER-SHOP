-- ACE GAMER SHOP: add the Popular Games flag and seed a researched starter selection.
-- Safe to run more than once. Existing manually selected popular games are preserved.
alter table public.games
  add column if not exists is_popular boolean not null default false;

update public.games
set is_popular = true
where upper(trim(name)) in (
  'GTA 5 LEGACY',
  'RED DEAD REDEMPTION 2',
  'BATTLEFIELD 6',
  'COD MODERN WARFARE 2019',
  'CYBERFUNK 2077 ULTIMATE EDITION',
  'ELDEN RING',
  'GHOST OF TSUSHIMA DIRECTORS CUT',
  'RESIDENT EVIL REQUIEM',
  'BLACK MYTH WUKONG',
  'GOD OF WAR 2018',
  'FC27',
  'NBA 2K27',
  'HOGWARTS LEGACY',
  'AC SHADOWS',
  'MONSTER HUNTER WORLD ICEBORNE',
  'MONSTER HUNTER RISE SUNBREAK',
  'DOTA 2',
  'TOM CLANCY RAINBOW SIX SIEGE',
  'COD BLACK OPS 6',
  'PALWORLD',
  'BALDURS GATE 3',
  'FORZA HORIZON 5',
  'THE WITCHER 3 WILD HUNT',
  'TEKKEN 8',
  'KINGDOM COME DELIVERANCE 2',
  'SPLIT FICTION',
  'CLAIR OBSCUR EXPEDITION 33',
  'RESIDENT EVIL 4 REMAKE',
  'GOD OF WAR RAGNAROK',
  'MARVEL SPIDER MAN 2',
  'HORIZON FORBIDDEN WEST',
  'THE SIMS 4',
  'BATTLEFIELD V'
);

"""Delete untitled and brand-name games, and repeated titles, from data/all*.json, then rebuild the index.

Run from the site root:   python tools/clean_catalog.py          (preview only)
                          python tools/clean_catalog.py --apply  (change files)
To save a game that was caught by mistake, add its ID to KEEP.
"""
import csv, json, re, sys

KEEP = set()
BRANDS = [
    'mario', 'minecraft', 'mineblox', 'sonic', 'pokemon', 'pikachu', 'hot wheels', 'barbie', 'elsa',
    'spider ?man', 'batman', 'superman', 'hulk', 'avengers', 'naruto', 'luffy', 'dragon ball', 'disney',
    'among us', 'roblox', 'fortnite', 'friday night funkin', 'fnf', 'angry birds', 'hello kitty',
    'minion', 'ben ?10', 'peppa', 'huggy', 'poppy playtime', 'grimace', 'skibidi', 'sprunki',
    'squid game', 'ronaldo', 'messi', 'talking tom', 'mr ?beast', 'gta', 'lego', 'simpson', 'shrek',
    'mickey', 'ladybug', 'pac-?man', 'tetris', 'fruit ninja', 'subway surf', 'candy crush',
    'temple run', 'geometry dash', 'five nights', 'fnaf', 'labubu', 'stumble guys', 'kirby', 'zelda',
    'doraemon', 'shin ?chan', 'moana', 'encanto', 'paw patrol', 'cocomelon', 'uno',
]
BRAND = re.compile(r'\b(' + '|'.join(BRANDS) + r')\b', re.I)
FILES = ['data/all.json'] + [f'data/all_{d}.json' for d in range(1, 8)]

def read(path):
    with open(path, encoding='utf-8-sig') as f:
        text = f.read()
    return json.loads(text), '\n' in text.strip()

def gid(game):
    return str(game.get('id') or game.get('Id'))

removed, titles = {}, set()
for game in read('data/all.json')[0]:
    title = str(game.get('Title') or game.get('title') or '').strip()
    key = re.sub(r'\W+', '', title.lower())
    if gid(game) in KEEP:
        titles.add(key)
    elif not title:
        removed[gid(game)] = ('untitled', title)
    elif BRAND.search(title):
        removed[gid(game)] = ('brand', title)
    elif key and key in titles:
        removed[gid(game)] = ('duplicate', title)
    titles.add(key)

count = {k: sum(r == k for r, _ in removed.values()) for k in ('brand', 'duplicate', 'untitled')}
print(f"{len(removed)} games to delete: {count['brand']} brand names, "
      f"{count['duplicate']} repeated titles, {count['untitled']} untitled")

with open('removed_games.csv', 'w', newline='', encoding='utf-8-sig') as f:
    csv.writer(f).writerows([['ID', 'Reason', 'Title'], *[[i, r, t] for i, (r, t) in removed.items()]])

if '--apply' not in sys.argv:
    print('Preview only: see removed_games.csv. Add --apply to change the files.')
    sys.exit()

index = {}
for path in FILES:
    games, pretty = read(path)
    seen, kept = set(), []
    for game in games:
        if gid(game) not in removed and gid(game) not in seen:
            seen.add(gid(game))
            kept.append(game)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(kept, f, ensure_ascii=False, indent=2 if pretty else None,
                  separators=None if pretty else (',', ':'))
    if path != FILES[0]:
        for i in seen:
            index.setdefault(i, int(path[-6]))
    print(f'{path}: {len(games)} -> {len(kept)}')

with open('data/game_index.json', 'w', encoding='utf-8') as f:
    json.dump(index, f, separators=(',', ':'))

with open('index.html', encoding='utf-8') as f:
    dead = sorted(set(re.findall(r'game\.html\?id=([\w-]+)', f.read())) & set(removed))
if dead:
    print('WARNING: index.html still links to deleted games:', ', '.join(dead))

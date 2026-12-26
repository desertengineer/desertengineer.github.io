"""Rebuild data/game_index.json (game ID -> daily file number).
Run from the site root after data/all_1.json ... all_7.json change."""
import json

index = {}
for day in range(1, 8):
    with open(f'data/all_{day}.json', encoding='utf-8-sig') as f:
        for game in json.load(f):
            index.setdefault(str(game.get('id') or game.get('Id')), day)

with open('data/game_index.json', 'w', encoding='utf-8') as f:
    json.dump(index, f, separators=(',', ':'))
print(len(index), 'games indexed')

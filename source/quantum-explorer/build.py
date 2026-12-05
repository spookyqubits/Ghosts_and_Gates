"""Build a self-contained browser page for each Spooky Labs game."""

import argparse
from html import escape
from pathlib import Path
from shutil import copyfile

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'src'
GAMES = {
    'Computing': [
        ('energy-valley', 'Energy Valley', 'Claim dial settings and find the lowest energy before the computer does.'),
        ('quantum-drift', 'Quantum Drift', 'Steer a shared quantum walker, then swap sides and see whose strategy holds up.'),
        ('ghost-choir', 'Ghost Choir', 'Recover a hidden bit string using classical questions and a simulated quantum oracle.'),
    ],
    'Quantum networks': [
        ('ghost-copy-shop', 'Ghost Copy Shop', 'Audit three copying machines with fresh qubits and look for a counterexample.'),
        ('ghost-switchboard', 'Ghost Switchboard', 'Create an endpoint pair before the links at your relay expire.'),
        ('ghost-post', 'Ghost Post', 'Send a sealed state through a five-hop route and decode the message at each stop.'),
    ],
    'Entanglement': [
        ('haunted-square', 'Haunted Square', 'Build a classical parity strategy and compare it with an ideal entangled team.'),
    ],
}
PLAYGROUNDS = {
    'Quantum measurement': [
        ('quantum-explorer', 'Quantum Explorer', 'Can two ghosts in separate rooms beat the odds? Build their strategy and test it with entangled photons.'),
    ],
    'Post-quantum cryptography': [
        ('ghost-telegraph', 'Ghost Telegraph', 'A zero went in and a one came out. How few bits can you put on the wire and still read the message?'),
        ('ghost-lock', 'Ghost Lock', 'Diagnose a failed secure delivery and spend your last ticks on the right repair.'),
    ],
    'Quantum machine learning': [
        ('ghost-trainer', 'Ghost Trainer', 'Share a shot budget between probing circuits and classifying unseen cards.'),
    ],
}
LAB_GUIDE = {
    'quantum-explorer': 'High school & college · Bell games and photon optics',
    'energy-valley': '10–15 min · measurement and averages',
    'quantum-drift': '10–15 min · signed amplitudes',
    'ghost-choir': '5–10 min · binary parity',
    'ghost-copy-shop': '10–15 min · X and Z measurement bases',
    'ghost-switchboard': '5–10 min · entangled pairs',
    'ghost-post': '5–10 min · X and Z corrections',
    'haunted-square': '10–15 min · parity and entanglement',
    'ghost-telegraph': 'College · modular arithmetic and ML-KEM',
    'ghost-lock': '5–10 min · key exchange and authentication',
    'ghost-trainer': '5–10 min · measurement and classification',
}
RESEARCH_ENGINES = {
    'quantum-explorer': 'quantum-explorer-engine.js',
    'ghost-lock': 'ghost-lock-engine.js',
    'ghost-trainer': 'ghost-trainer-engine.js',
}


def navigation(url, label):
    return f'<nav aria-label="Site navigation"><a href="{escape(url, quote=True)}">{escape(label)}</a></nav>'


def page(title, category, intro, content, css, nav, audience):
    return f'''<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} | Spooky Qubits</title><meta name="description" content="{escape(intro, quote=True)}">
<style>{css}</style></head>
<body><main>
{nav}
<header><p class="brand">Spooky Qubits · {escape(audience)} · {escape(category)}</p><h1>{escape(title)}</h1><p>{escape(intro)}</p></header>
{content}
</main></body></html>
'''


def game_page(category, game, nav):
    slug, title, intro = game
    body = (SOURCE / f'{slug}.html').read_text(encoding='utf-8')
    if body.lstrip().lower().startswith('<!doctype html>'):
        return body.replace('<!--GAME_NAV-->', nav, 1)
    scripts = (SOURCE / 'lab.js').read_text(encoding='utf-8')
    game_css = (SOURCE / 'lab.css').read_text(encoding='utf-8')
    audience = 'College' if category in PLAYGROUNDS else 'College labs'
    if slug in RESEARCH_ENGINES:
        engine = (SOURCE / RESEARCH_ENGINES[slug]).read_text(encoding='utf-8')
        seeded_random = (SOURCE / 'lab-random.js').read_text(encoding='utf-8')
        scripts = '\n'.join((scripts, seeded_random, engine))
        game_css += (SOURCE / 'research-games.css').read_text(encoding='utf-8')
    if slug == 'quantum-explorer':
        audience = 'High school & college'
        def asset(name):
            return (SOURCE / name).read_text(encoding='utf-8')
        game_css += '\n'.join(asset(name) for name in ('quantum-explorer.css', 'filter-bench.css', 'bell-game.css'))
        modes = [('bell', 'Bell game', asset('bell-game.html') + asset('bell-data.html')),
                 ('filters', 'Filter bench', asset('filter-bench.html')),
                 ('sources', 'Compare sources', body)]
        tabs = []
        panels = []
        for key, label, fragment in modes:
            active = key == 'bell'
            tabs.append(f'<button type="button" class="fb-tab" id="tab-{key}" role="tab" aria-controls="view-{key}" aria-selected="{str(active).lower()}" tabindex="{0 if active else -1}">{label}</button>')
            panels.append(f'<div id="view-{key}" role="tabpanel" aria-labelledby="tab-{key}"{"" if active else " hidden"}>{fragment}</div>')
        body = '<div class="fb-tabs" role="tablist" aria-label="Quantum experiments">' + ''.join(tabs) + '</div>\n' + '\n'.join(panels)
        for name in ('quantum-explorer-plot', 'quantum-explorer-ui', 'filter-bench-engine',
                     'filter-bench-scene', 'filter-bench-ui', 'bell-game-engine', 'bell-map',
                     'bell-data', 'bell-game-ui', 'quantum-explorer-tabs'):
            script = asset(name + '.js')
            body += f'\n<script>{script}</script>'
    return page(title, category, intro, f'<script>{scripts}</script>\n{body}', game_css, nav, audience)


def card(game, href, image):
    slug, title, intro = game
    return f'''<article class="panel lab-card">
  <img class="lab-card-art" src="{escape(image, quote=True)}" width="400" height="205" alt="">
  <div class="lab-card-copy">
    <h3>{escape(title)}</h3>
    <p>{escape(intro)}</p>
    <p class="lab-card-meta">{escape(LAB_GUIDE[slug])}</p>
    <a class="button" href="{escape(href, quote=True)}">Play {escape(title)}</a>
  </div>
</article>'''


def collection_style():
    return (SOURCE / 'lab.css').read_text(encoding='utf-8') + (SOURCE / 'overview.css').read_text(encoding='utf-8')


def overview_page(*, file_links=False, nav=''):
    suffix = 'index.html' if file_links else ''
    sections = []
    for category, games in GAMES.items():
        cards = ''.join(card(game, f'{game[0]}/{suffix}', f'assets/{game[0]}.svg') for game in games)
        sections.append(f'<section class="group"><h2>{escape(category)}</h2><div class="cards">{cards}</div></section>')
    intro = 'Find the lowest energy, send a quantum state across a network, or build a winning entanglement strategy.'
    return page('Spooky Labs', 'Browser activities', intro, '\n'.join(sections), collection_style(), nav, 'High school & college')


def build(output, *, file_links=False, game=None):
    # Individual exports can also build games published as independent playgrounds.
    groups = GAMES | PLAYGROUNDS if game else GAMES
    illustrations = output / 'assets'
    illustrations.mkdir(parents=True, exist_ok=True)
    for category, games in groups.items():
        for activity in games:
            slug = activity[0]
            if game and game != slug:
                continue
            directory = output / slug
            directory.mkdir(parents=True, exist_ok=True)
            if category == 'Post-quantum cryptography':
                nav = navigation('https://spookyqubits.com/post-quantum-cryptography/', category)
            elif category in PLAYGROUNDS:
                nav = navigation('https://spookyqubits.com/#collections', 'Collections')
            else:
                nav = navigation('../index.html', 'Spooky Labs')
            (directory / 'index.html').write_text(game_page(category, activity, nav), encoding='utf-8')
            copyfile(SOURCE / 'assets' / f'{slug}.svg', illustrations / f'{slug}.svg')
    if not game:
        overview = overview_page(file_links=file_links, nav=navigation('../index.html', 'Spooky Qubits'))
        (output / 'index.html').write_text(overview, encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT)
    parser.add_argument('--game', choices=[slug for games in (GAMES | PLAYGROUNDS).values() for slug, _, _ in games])
    args = parser.parse_args()
    build(args.output, file_links=args.output.resolve() == ROOT, game=args.game)

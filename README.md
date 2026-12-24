# The Ruby Trader

Buy cheap, sell dear, mind the goblins. A trading adventure on an isle of seventy towns, where a hundred rubies will buy you immortality.

**Play it at https://ragesoss.github.io/therubytrader/**

| | |
| --- | --- |
| ![The map, showing what tools sell for in each town you've heard from](docs/media/screenshots/map.jpg) | ![The market in Grifola](docs/media/screenshots/market.jpg) |
| ![An encounter with a gryphon](docs/media/screenshots/encounter.jpg) | ![The dungeon of Myotis, in section](docs/media/screenshots/dungeon.jpg) |

It began in 2019 as a first video game, written in Ruby with [Gosu](https://www.libgosu.org/) and inspired by [Space Trader](https://en.wikipedia.org/wiki/Space_Trader_(Palm_OS)). That version is still here, in the folders it always lived in. The browser version is in `docs/`, and carries on from where the commits left off.

## How to play

You have a hundred copper, your grandmother's kitchen knife, and an idea. Buy things where they're cheap and sell them where they aren't. Save up for rubies. When you have a hundred, take them to the gate, once you've found out where it is.

The arrow keys and Enter will do for everything. So will a mouse, or a finger. Your journey is saved in your browser whenever you come to a town or leave one.

## From the Ruby version to this one

| | Ruby, 2019 | Browser |
| --- | --- | --- |
| The isle | One map from Red Blob Games, with [another for every game](https://github.com/ragesoss/therubytrader/commit/1115cf5) just begun | A new isle raised from any name you type, with rivers, roads and sea lanes. The 2019 map is in there too, as "the first isle" |
| Towns | 70, nearly all named after plants and fungi | The same 70, with festivals, famines, gossip, notices and outfitters |
| Goods | 8, with supply, demand and weight | 12. Prices drift, news moves them, and the journal remembers every one you've seen or heard |
| Foes | 13, in five biomes | 50, in twenty biomes. Beating the same kind again still makes you better at it |
| Fighting | Fight or run | Fight, run, talk, or throw it your lunch. All four skills count for something |
| Dungeons | Three to five levels, and a way out | Seven to an isle, each with something at the bottom that has a name |
| Quests | A bad penny, and ascending | The bad penny and fifteen other wonders, twelve companions, errands, and the gate to be found |
| The end | "You have ascended!" | "You have ascended!", and then some |

The code keeps the shape of the original (`concepts`, `actions`, `interfaces`, `state`, `utilities`), so `concepts/town.rb` became `docs/js/concepts/town.js`, and so on.

## Running it

The browser version is plain HTML, CSS and JavaScript modules. There's nothing to install and nothing to build, but it does need a web server:

```
npm start      # python3 -m http.server 8000 --directory docs
npm test       # needs Node 22 or later
```

Then open http://localhost:8000. The tests include a simulated trader who plays whole journeys. Add `?isle=anything` to the address to have the next new game suggest an isle of that name.

The original:

```
bundle install
bundle exec ruby therubytrader.rb
```

## Publishing it

It's served straight from `docs/` by GitHub Pages: in **Settings → Pages**, choose **Deploy from a branch**, pick the branch and the `/docs` folder, and save.

## Credits

Art, music and sounds are from [The Battle for Wesnoth](https://www.wesnoth.org), town plans from [watabou](https://watabou.itch.io/medieval-fantasy-city-generator), and the first isle from [Red Blob Games](https://www.redblobgames.com/maps/mapgen2/). Everyone is thanked by name in [CREDITS.md](CREDITS.md), with the licences their work is shared under.

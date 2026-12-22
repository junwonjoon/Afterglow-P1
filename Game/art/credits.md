# Afterglow sound credits

All environmental sounds play from bundled data. The recordings below were released under CC0 by their creators. The game contains short, processed mixes. Solo play never requests microphone access. In a shared walk, only turning on your own microphone requests access.

## Walking surfaces

- Kenney — [Impact Sounds](https://kenney.nl/assets/impact-sounds) and [RPG Audio](https://kenney.nl/assets/rpg-audio). Concrete, carpet, wood, snow, grass and shoe transients.
- rubberduck — [100 CC0 SFX 2](https://opengameart.org/content/100-cc0-sfx-2) and [40 CC0 Water, Splash, Slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx). Short steps on dry, wooden and wet ground, with individual splashes.

`steps.wav` holds five 400 ms variations each of stone, grass, wood, sand and shallow water at 24 kHz mono. Layers were trimmed, filtered, resampled and mixed with generated granular friction and low impacts. Cadence, left/right placement, the takeoff and landing envelopes and underpass reflections are applied at runtime.

## Animals

- Benjamin Burnes / Abstraction — [Micro Pack · Cat Meows, original readme](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/f2b6264f9ab89fabc266914c3654685d68c5a39b/Micro%20Pack%20-%20Cat%20Meows/_README.txt). Food Time takes 4, 16, 8 and 11.
- Rango Mango — [Solo Seagull Sound Effects](https://opengameart.org/content/solo-seagull-sound-effects). Seagull Ambient takes 2, 4, 7 and 1.

`voices.wav` holds four cat and four gull calls, each in a 1.2 second slot at 24 kHz mono. The isolated calls use band filtering, a soft gate, individual speed and level adjustment, and short fades.

A [CC0 archive snapshot](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/tree/f2b6264f9ab89fabc266914c3654685d68c5a39b) supplied the footstep layers and cat sources. The gull calls came from OpenGameArt.

## Driftwood fire

- Spandau — [campfire.wav](https://freesound.org/people/Spandau/sounds/40699/), recorded outdoors in Vermont.
- myLoop — [Fireplace](https://freesound.org/people/myLoop/sounds/852107/), a campfire in Munich.
- kingsrow — [Fire Crackling 01.wav](https://freesound.org/people/kingsrow/sounds/181563/), a small wood fire.

The three [CC0](https://creativecommons.org/publicdomain/zero/1.0/) recordings were trimmed, filtered and mixed to mono at 24 kHz. `fire.wav` starts with an 18-second crossfaded bed followed by eight 750 ms crackles. The game varies the spacing, level and pitch of individual cracks, with the same direction and distance as the coals.

## Runtime sound

The original score, wind, foliage, waves, purr, dolphin splashes, bells, train motor and wheel joints use Web Audio synthesis in `src/sound.js` and `src/acoustic.js`. Source and listener movement, distance and intervening surfaces affect the mix. These credits do not apply to the rest of the game or its artwork.

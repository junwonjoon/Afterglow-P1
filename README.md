# Afterglow Together

[Walk into the village](https://junwonjoon.github.io/Afterglow-P1/) · [Original solo edition](https://junwonjoon.github.io/Afterglow/)

A quiet first-person walk for one to four people in a seaside village. Catch the local train up the hill, pick a window seat in the tea house, or stay on a bench and watch the light change. This is a separate desktop browser preview. English and 한국어 are available in Settings.

## Meet a friend

1. Pick a look in **Wardrobe**, then choose **Walk together → Online link → Create a room**.
2. Use **Copy invite link** and send it privately. The link lets a friend request entry while the host keeps the room open.
3. A guest opens the link, picks a name and chooses **Ask to join**. Check the four digits with each other through a trusted channel. The host selects **Admit**.
4. Meet at the hilltop lookout. Everyone starts with their mic off. Press **V** if you want to speak. Joining and listening work without mic access.

**한국어** · 설정에서 한국어를 고른 뒤 **함께 걷기 → 온라인 링크 → 방 만들기**를 누르세요. 친구에게 링크를 보내고 네 자리 번호를 서로 확인한 뒤 승인하면 전망대에서 만나요. **G**로 친구와 초대를 관리하고 **V**로 내 마이크를 켜거나 끌 수 있어요. 거리가 멀어져도 기본 모드에서는 목소리가 그대로 들려요.

| Control | Action |
| --- | --- |
| WASD, mouse or arrow keys | Walk and look around |
| Shift, Space | Run, jump or stand up |
| F | Sit or stand, or take an empty helm as a passenger |
| E | Use the nearby object, greet a neighbour, fish, board a boat or step ashore |
| C | Choose a cup before ordering tea |
| G | Friends, invitations, voice settings, games and wardrobe |
| V | Toggle your own microphone or cancel a pending request |
| R | Wave |
| M | Locate friends, choose a numbered activity and travel there |
| Esc | Settings, weather and time |

The host sets the sky, 40-minute clock and voice mode. **Whole village** keeps speech at a consistent level. **Direction & distance** adds positioning and caps the distance and obstruction adjustment at 4 dB. Each listener can turn an individual voice down to zero. A hidden tab turns its mic off. Turn it back on yourself when you return.

In **G → Voice settings**, adjust mic gain (0–200%) and check the input meter. Adjust all incoming voices or one friend at a time (0–100%). These settings last for the visit. The default **Ambience** setting of 50% now plays the background at the old 10% level. It leaves voice, footsteps and music controls independent.

## Play together

Open **M** and select a pin or activity. **Go to** moves just you, even in a room. The seven destinations are Tag at the square, Hide and seek in Dusk Alley, Red light, green light on the beach, fishing, skipping stones, the tea house and the boat landing. Each friend gets a separate place to stand. Visiting a play area keeps the invitation and start controls with the host.

**지도** · **M**에서 번호나 놀이를 고르고 **순간이동**을 누르면 나만 이동해요. 함께 놀려면 **G**에서 방장이 한 판을 제안해요. 놀이에 참여 중이거나 숨바꼭질이 진행 중이면 순간이동은 잠시 쉬어요.

At the fishing pier, press **E** to cast and again when the float dips. Friends can see each other's tackle, splashes, catch and release.

At the tea house, use **F** to sit at the window table. Four stools face each other in pairs. Choose a cup with **C**, order with **E** and press **E** for another sip when prompted. Use **F** or **Space** to get up.

At the pier, face the stopped boat and press **E**. The first aboard takes the wheel and three friends can take the remaining seats. **W/S** move ahead or reverse and **A/D** turn the wheel. Slow down at a pier and press **E** to moor or step ashore. Stopped in open water, look out over the side to fish or press **Space** to swim. Press **E** to climb back aboard. A passenger can press **F** when the helm is free.

**함께 배 타기** · 잔교에서 배를 보고 **E**를 누르면 먼저 탄 사람이 운전해요. 나머지 세 명도 **E**로 탈 수 있어요. 운전석이 비면 동승자가 **F**로 운전대를 잡아요.

Open **G → Play a game**. The host proposes a round and starts it once at least one friend joins. Only volunteers move to the play area. Leave or end the game from the same menu.

- **Tag** · Stay near the village well for 75 seconds. Press **E** within 1.25 m to tag a friend. Each tag gives three seconds of protection.
- **Hide and seek** · Hide for 25 or 40 seconds. The seeker has 90 seconds to find everyone. Keep a friend in sight within 12 m for a moment and press **E**. Player map pins and voice pause during the game. Turn the mic back on yourself afterwards.
- **Red light, green light** · Reach the beach flags within 90 seconds. Follow the text and sound cues. Moving on red costs one step.

## What a room shares

The host coordinates admission, a maximum of four walkers, bench and train seats, the train timetable, weather, residents, cats, doors, objects and the boat. Walk through open train doors to board. Motion and sounds are rendered by each browser, so exact frames and local effects may differ. The solo save stays separate from the visit.

Keep the host tab open and active. Closing it ends the room. Locking or renewing an invitation retires the old link. Removing someone disconnects their visit and changes the invitation. New visits need approval. There is no account or host migration.

## Connection and privacy

- Share links with people you trust. A name is self-chosen. The four digits help match a pending request to your friend. They do not establish identity.
- Solo walks use the assets bundled in the page. **Tabs on this browser** uses a local browser channel for invitations between tabs of the same profile and origin.
- **Online link** exchanges encrypted connection messages using the [public EMQX broker](https://www.emqx.com/en/mqtt/public-mqtt5-broker). It uses [Cloudflare STUN](https://developers.cloudflare.com/realtime/sfu/get-started/connection-patterns/) to help establish direct WebRTC connections. These services can observe network metadata such as your IP address. Peers may also learn your IP. Public infrastructure can be unavailable.
- The invitation is in a URL fragment. The game clears it on opening. The host keeps its private key in memory. Invitation messages use browser Web Crypto and temporary keys. The game does not ask the broker to retain messages. Treat the link as private even after sharing it in a messenger.
- World updates travel between each guest and the host over WebRTC. Voice travels directly between each pair. The game does not send voice to the invitation service or add voice to sound postcards. Calls need a compatible browser and network. There is no [TURN relay](https://webrtc.org/getting-started/turn-server), so some networks cannot connect.
- A separate repository and path do not create a separate browser origin. The original and preview sites share the GitHub Pages origin. The preview uses dedicated storage keys. Browser permissions can apply across paths on that origin.

## Build and test

Use Node.js 22.12 or newer and a recent desktop Chrome or Chromium with WebGL 2. Install the locked developer dependencies with `npm ci`. If Chrome is not installed, set `CHROME` to its executable or install Playwright Chromium with `npx playwright install chromium`.

| Command | Scope |
| --- | --- |
| `npm run build` | Make a local studio build and the self-contained Pages release in `docs/index.html` |
| `npm test` | World, single-player browser, sound and local shared-walk regression tests |
| `npm run test:party` | Invitations, looks, 68 bench positions, four tea seats, shared steering and boat seats, three games and two tabs with synthetic audio |
| `npm run test:release` | Verify release bytes, script policy, privacy, localization, four visitors and a full room |
| `npm run test:friends` | Opt-in live broker and STUN test with four isolated browser profiles |
| `npm run test:soundscape` | Measure the environmental mix in real time |

For development, serve `docs/` on localhost. The release omits the studio camera and test handles. GitHub Pages serves `main` from `/docs`. A release check can target the deployed site with `WALK_SITE=https://junwonjoon.github.io/Afterglow-P1/ node Game/tests/together.cjs --online --four`. Browser profiles on one computer cannot establish compatibility between independent home networks.

[Recording credits](Game/art/credits.md) · [Gowun Dodum and Wanted Sans licenses](Game/src/fonts/OFL.txt)

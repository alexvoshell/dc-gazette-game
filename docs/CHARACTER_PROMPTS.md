# Character & Enemy Image Prompts

Copy-paste prompts for generating consistent character art for an expressive 80s arcade beat-'em-up. Anime-inspired and AI-assisted art are welcome. Frame layout and anchors must still match [SPRITE_SPEC.md](SPRITE_SPEC.md).

Replace **`[CHARACTER]`** and **`[PALETTE]`** with the briefs at the bottom (or any new character concept). Always keep the **Master Style Prefix** identical so the whole cast feels drawn by the same arcade team.

---

## Master Style Prefix

Prepend this block to every pose prompt. Keep one approved reference image and palette attached to each generation so the character design stays consistent:

> Original anime-inspired arcade beat-'em-up character illustration with the energetic acting and bold staging of an 80s action cartoon. Confident ink-like dark outlines, clear cel-shaded forms, saturated but controlled colors, expressive face and hands, readable silhouette at small game size, slight 3/4 side-view belt-scroller camera. Character facing right. Centered with feet aligned to a consistent horizontal baseline. Keep the outfit, face, proportions, lighting, and palette consistent with the supplied character reference. Transparent background when available; otherwise use flat solid magenta (#FF00FF) for clean removal. No ground shadow, scenery, text, logos, or UI. Original design; do not copy a specific existing character.

---

## MVP Pose Strips (Rows 0–5)

### Row 0 — `idle` (4 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 4 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) in a fighting stance idle animation: subtle rhythmic breathing bob, knees slightly bent, fists raised, hair/cloth gently fluttering between frames. Consistent proportions, head height, and exact foot placement across all 4 frames.

### Row 1 — `walk` (6 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 6 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) in a lively side-scrolling walk cycle moving right: slight forward lean, swinging arms, clear leg stride, lively upward/downward bob on contact and passing poses. Keep the exact outfit and proportions across all 6 frames.

### Row 2 — `jump` (3 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 3 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) jumping: (1) upward launch with knee tucked and arms lifting, (2) mid-air apex tucked compactly, (3) downward landing preparation with legs extended down. Consistent proportions across all 3 frames.

### Row 3 — `attack` / Quick Jab (3 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 3 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) throwing a snappy forward jab to the right: (1) tight windup pulling fist back, (2) full punch extension with exaggerated large fist and bright smear highlight, (3) quick recoil back toward stance.

### Row 4 — `hurt` / Hitstun (2 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 2 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) recoiling from a punch: (1) sharp knockback lean left, eyes squeezed shut, arms thrown wide, (2) deeper stagger pose leaning further back. Expressive cartoon arcade reaction.

### Row 5 — `defeated` / KO (1 frame)

> `[STYLE PREFIX]` Single sprite of `[CHARACTER]` (`[PALETTE]`) knocked out flat on their back on the ground, head pointing left and boots pointing right, arms splayed, dizzy/defeated expression, resting low along the bottom baseline.

### HUD Portrait (`portrait.png`)

> Anime-inspired arcade character-select bust portrait of `[CHARACTER]` (`[PALETTE]`), matching the supplied reference design, expressive confident face looking slightly right toward screen center, clean cel shading and bold outline, flat solid magenta (#FF00FF) background, clean square framing, no text, logo, or frame border.

---

## Expanded Moveset Strips (Milestone M1 — Rows 6–10)

### Row 6 — `attack2` / Follow-Up Cross (3 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 3 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) throwing a fast step-in cross punch to the right: (1) rotating hip windup, (2) wide extended opposite fist with crisp white-yellow motion streak, (3) quick pull-back into guard.

### Row 7 — `attack3` / Combo Finisher (4 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 4 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) executing a heavy combo finisher to the right: (1) coiled windup, (2) explosive uppercut or sweeping haymaker mid-swing, (3) dramatic wide follow-through with bold arcade impact arc, (4) recovery settling back into stance.

### Row 8 — `jump_attack` / Flying Kick (2 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 2 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) performing a classic arcade flying jump kick to the right: (1) knee tucked tightly mid-air preparing kick, (2) body angled horizontally with leading boot extended sharply forward and trailing arm back for balance.

### Row 9 — `special` / Crowd-Clear (4 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 4 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`) performing a spinning crowd-clear special move: (1) crouched charge with subtle bright aura, (2) explosive 360-degree spin strike facing right with bold circular motion arc, (3) opposite spin follow-through facing left, (4) landing recovery pose facing right.

### Row 10 — `knockdown` & `getup` (4 frames)

> `[STYLE PREFIX]` Horizontal sprite strip of 4 evenly spaced frames showing `[CHARACTER]` (`[PALETTE]`): (1) airborne tumbled backward from a heavy hit, (2) bouncing flat on the ground, (3) pushing up onto one knee, (4) rising halfway back toward fighting stance.

---

## Ready-to-Use Cast Briefs

### Playable Characters

#### `gabe` (Paperboy delivery rider)

- **`[CHARACTER]`:** Newspaper courier with tousled dark hair, a rust-orange jacket, blue jeans, canvas Gazette bag, and red bicycle.
- **`[PALETTE]`:** Rust (`#A65330`), blue-gray (`#344E5A`), red (`#A1322D`), tan (`#A18B64`).
- **Asset folder:** `public/assets/sprites/characters/gabe/`
- **Current status:** Rows 0 (idle, 4f), 1 (pedaling walk, 6f), and 3 (newspaper swing from the Gazette bag, 3f) are dedicated per-frame generated poses with the red bicycle in every row; frame 1 of each row is the anchor, and frames 2+ were regenerated in a previous-frame-conditioned round so the bicycle design stays consistent across each animation. Rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive.

#### `gwen` (Paperboy delivery rider)

- **`[CHARACTER]`:** A young woman newspaper courier in a green knit cap, round glasses, a dark charcoal jacket and dark trousers, riding a small green moped with a canvas Gazette bag.
- **`[PALETTE]`:** Forest green (`#356B4B`), charcoal (`#343B35`), dark trousers (`#343637`), tan bag (`#A18B64`).
- **Asset folder:** `public/assets/sprites/characters/gwen/`
- **Current status:** Rows 0 (idle, 4f), 1 (moped ride-bob, 6f), and 3 (newspaper swing from the Gazette bag, 3f) are dedicated per-frame generated poses with the small green moped in every row; frame 1 of each row is the anchor, and frames 2+ were regenerated in a previous-frame-conditioned round so the moped design stays consistent across each animation. Rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive.

#### `lars` (default playable hero — delivered MVP)

- **`[CHARACTER]`:** Veteran silver-haired investigator in a belted khaki trench coat over a dark charcoal suit, crisp white shirt, dark tie, full trimmed beard, dark dress shoes, and bold ink outlines.
- **`[PALETTE]`:** Khaki trench (`#9E885D`), charcoal suit (`#3B4646`), warm skin (`#DFB599`), silver-white hair/beard (`#C8CFD0`).
- **Asset folder:** `public/assets/sprites/characters/lars/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (punch, 3f) are dedicated per-frame generated poses; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive.

#### `street-hero` (alternate starter hero)

- **`[CHARACTER]`:** Energetic early-90s street-smart newspaper courier brawler wearing a rolled-sleeve jacket, fingerless gloves, cuffed jeans, chunky high-top sneakers, and a fluttering headband.
- **`[PALETTE]`:** Golden yellow jacket (`#F2C12E`), cobalt jeans (`#294E87`), crimson headband (`#E63946`), warm skin tone (`#F0C29E`), orange-red punch accent.
- **Asset folder:** `public/assets/sprites/characters/street-hero/`

#### `commando` (magic-wave hero)

- **`[CHARACTER]`:** A realistic modern-day special operations commando with a matte olive combat helmet, modern olive camouflage uniform, tactical vest and combat boots, a slung rifle strapped diagonally across his back, carrying a small handheld signal box.
- **`[PALETTE]`:** Olive green (`#526147`), dark olive (`#414734`), khaki camo (`#A18B64`), small signal box with a cyan indicator (`#65D9EB`).
- **Asset folder:** `public/assets/sprites/characters/commando/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (signal-box thrust, 3f) are dedicated per-frame generated poses with the slung rifle visible in every row; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive. The blue chevrons the box fires are drawn procedurally by the renderer and are never part of the sheet art.

### Enemies

#### `maduro` (Stage 5 boss)

- **`[CHARACTER]`:** Boss wearing a red, blue, and yellow Venezuela tracksuit with dark hair, thick mustache, and black sneakers.
- **`[PALETTE]`:** Tracksuit red (`#C62828`), deep red (`#B71C1C`), cobalt blue (`#1E50A2`), warm skin (`#C88C62`).
- **Asset folder:** `public/assets/sprites/enemies/maduro/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (heavy punch, 3f) are dedicated per-frame generated poses; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive. `520` HP boss, `1.35×` render scale, plus a procedural soccer-ball ranged attack (never drawn in the sheet art). Appears solo as the single-wave boss in Stage 5: Maduro Bathroom.

#### `guard-commander` (senior compound guard)

- **`[CHARACTER]`:** Senior guard in olive camouflage, a peaked tan cap, dark utility belt and black boots, armed with a handheld tazer unit.
- **`[PALETTE]`:** Olive camouflage (`#455338`), dark olive (`#343D2A`), tan (`#A18B64`), warm skin (`#BB835F`).
- **Asset folder:** `public/assets/sprites/enemies/guard-commander/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (tazer strike, 3f) are dedicated per-frame generated poses with the tazer unit held in every row; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive. Appears in the Maduro stages only.

#### `maduro-guard` (compound guard)

- **`[CHARACTER]`:** Upright guard in an olive camouflage uniform, green beret, dark utility belt and black boots, carrying a police baton.
- **`[PALETTE]`:** Olive camouflage (`#455338`), dark olive (`#343D2A`), warm skin (`#BB835F`).
- **Asset folder:** `public/assets/sprites/enemies/maduro-guard/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (baton swing, 3f) are dedicated per-frame generated poses with the baton held in every row; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive. The guard appears only in the Maduro stages.

#### `jeva` (mobile melee fighter)

- **`[CHARACTER]`:** Shaved-head street fighter wearing a dark green bomber jacket, fingerless gloves, camouflage cargo trousers and black boots, wielding a metal pipe.
- **`[PALETTE]`:** Forest green (`#384838`), olive camouflage (`#484A34`), warm skin (`#BB896B`), dark accents (`#272923`).
- **Asset folder:** `public/assets/sprites/enemies/jeva/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (pipe swing, 3f) are dedicated per-frame generated poses with the pipe held in every row; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive.

#### `gordo` (heavy kick fighter)

- **`[CHARACTER]`:** Broad street fighter with a tied bandana, short beard, dark hoodie, brown shirt, olive cargo trousers and heavy shoes.
- **`[PALETTE]`:** Charcoal hoodie (`#29333B`), olive trousers (`#60553B`), warm skin (`#B48260`), khaki bandana (`#827351`).
- **Asset folder:** `public/assets/sprites/enemies/gordo/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (front kick, 3f) are dedicated per-frame generated poses; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive.

#### `rudo` (agile kick fighter)

- **`[CHARACTER]`:** Lean street fighter wearing a black beanie, dark striped tracksuit, and worn light sneakers.
- **`[PALETTE]`:** Dark teal jacket (`#263F40`), deep teal trousers (`#203638`), muted stripes (`#A39A78`), warm skin (`#C28E6D`).
- **Asset folder:** `public/assets/sprites/enemies/rudo/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (front kick, 3f) are dedicated per-frame generated poses; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive.

#### `gang-banger` (mobile melee fighter)

- **`[CHARACTER]`:** Tattooed street fighter with short dark hair, a worn light tank top, olive cargo trousers, dark wristbands, and scuffed shoes.
- **`[PALETTE]`:** Warm brown skin (`#AD795B`), cream tank top (`#D4C8AD`), olive trousers (`#354934`), dark accents (`#443C30`).
- **Asset folder:** `public/assets/sprites/enemies/gang-banger/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (punch, 3f) are dedicated per-frame generated poses; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive.

#### `street-tough` (heavy neighborhood grunt)

- **`[CHARACTER]`:** Athletic neighborhood tough in a red and navy basketball jersey, loose dark teal pants, red-and-navy baseball cap, chain, and high-top sneakers.
- **`[PALETTE]`:** Burgundy jersey (`#963D4A`), navy accents (`#2C4264`), dark teal pants (`#27313C`), warm brown skin (`#BB835F`), gold jewelry (`#DCA953`).
- **Asset folder:** `public/assets/sprites/enemies/street-tough/`
- **Current status:** Rows 0 (idle, 4f), 1 (walk, 6f), and 3 (heavy punch, 3f) are dedicated per-frame generated poses; rows 2, 4, and 5 (jump, hurt, KO) are kept from the original sheet as pose-derived MVP variations. Replace them as dedicated jump/hurt/KO poses arrive.

#### `brawler` (standard melee grunt)

- **`[CHARACTER]`:** Bulky 90s street punk grunt wearing a sleeveless vest, dark sunglasses, spiky hair, fingerless gloves, cargo pants, and heavy combat boots.
- **`[PALETTE]`:** Royal purple vest (`#9B3FBF`), charcoal pants (`#2D2D3A`), black shades (`#141418`), muted skin tone (`#D6B097`).
- **Asset folder:** `public/assets/sprites/enemies/brawler/`

#### `sprinter` (fast flanker)

- **`[CHARACTER]`:** Lean acrobatic punk runner wearing a boxy retro windbreaker, backwards cap, sport visor, slim joggers, and bright high-top sneakers, crouched forward aggressively.
- **`[PALETTE]`:** Teal windbreaker (`#1B9AAA`), dark slate joggers (`#1F2933`), bright yellow cap/visor accent (`#F4D35E`), warm skin tone (`#E2B89A`).
- **Asset folder:** `public/assets/sprites/enemies/sprinter/`

### Future Archetype Templates

- **Heavy Bruiser:** Towering wide-shouldered arcade tough guy in a torn crimson jacket, suspenders, thick forearms, square jaw, steel-toed boots.
- **Stage Boss (`96×96` cells):** Imposing 90s cartoon syndicate boss in a sharp pinstripe trench coat, tilted fedora, oversized dramatic silhouette, signature prop weapon.

---

## Quick Post-Processing Checklist

1. Remove the flat generation background to clean transparency and inspect edges for color fringing.
2. Match character scale, face, costume details, and lighting across poses using the approved reference.
3. Place each frame in a `64×64` source cell with feet anchored at `(32, 60)`; do not pixel-snap the drawing unless a pixel-art treatment is an intentional choice.
4. Assemble into `sheet.png` matching the row order in [SPRITE_SPEC.md](SPRITE_SPEC.md). The current canvas renders at low logical resolution, so review the in-game result.
5. Drop into `public/assets/sprites/...` and preview with `npm run dev` (press `H` for hitbox overlay).

## Related Docs

- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Delivery checklist & folder paths
- [SPRITE_SPEC.md](SPRITE_SPEC.md) — Cell sizes, anchor points, and exact row layout
- [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Stage parallax, prop, and pickup prompts
- [CONTRIBUTING.md](CONTRIBUTING.md#add-a-character) — [Add a Character](CONTRIBUTING.md#add-a-character) & [Add an Enemy](CONTRIBUTING.md#add-an-enemy)
- [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md) — Add a delivery rider and update Paperboy stage rosters
- [public/assets/README.md](../public/assets/README.md) — Drop-in asset folder tree
- [README.md](../README.md) — Quick start & controls

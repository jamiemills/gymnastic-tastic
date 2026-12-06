# Gymnastics Movement Realism Research

Date: 2026-12-06
Purpose: make the five apparatus movements in Gymnastic-tastic read as recognisable versions of the real skills, and define a try-out mode.

## Method

Retrieved current coaching and technical descriptions for each requested skill on 2026-12-06. Sources are listed at the end. The aim is not a biomechanical simulation; it is a readable 2D side-view arcade animation that preserves the defining phases, body shapes and apparatus interaction of each skill.

## Shared animation principles

1. **Shape first, spin second.** Every skill has a named body shape (arch, hollow, layout, tuck, pike, straddle, lunge). The shape should be readable even when the whole body is rotating.
2. **Show the setup.** A skill starts before the flip: run/hurdle, lunge/needle kick, swing/tap, or trampoline bounce. The setup makes the skill identifiable.
3. **Contact and release need a beat.** Floor handsprings need a hand-contact moment; vault needs a table-block moment; high bar needs a release/catch moment; trampoline needs a bed-compression moment.
4. **Land on the correct shape.** Gymnasts land in a lunge for aerials, feet under hips for a standing back handspring, a controlled two-foot landing for vault/trampoline, and a step or stick for high bar.
5. **Do not use a tuck for everything.** Tucking is correct for a back tuck, Kovacs salto and some trampoline flips; it is wrong for a back handspring, round-off, aerial, layout or flyaway layout.

## Floor: standing back handspring

Real phases from GymnasticsHQ:

- Sit, lean and push: knees bend, body leans backward, legs push.
- Tight arch: body travels backward in an arch, eyes on the hands.
- Tight arch handstand: hands contact the floor, shoulders block, body inverted.
- Tight hollow: core snaps, legs together, arms by the ears.
- Landing: feet come down under the hips for a standing skill; chest up.

Game translation:

- Start standing, arms low.
- Swing arms back/up while bending knees.
- Push backward into an arch with arms by the ears.
- Rotate backward; at inversion, use a long arch/hollow shape rather than a tuck.
- Snap legs down, land with feet under hips, chest up, arms by the ears.
- Gesture: backward-then-forward swipe remains correct.

## Floor: round-off back handspring

Real phases from GymnasticsHQ:

- Hurdle with arms reaching overhead.
- Lunge/mountain-climber entry; back leg kicks up like a needle kick.
- First hand lands turned to the side; second hand makes a three-quarter turn and lands like a T.
- Legs snap down together, like a handstand snap-down, and rebound.
- The round-off finishes facing backward, ready for the back handspring.

Game translation:

- Run/hurdle, then a lunge with one leg kicking high behind.
- Show an inverted straddle/cartwheel shape with arms down; then snap to two feet facing backward.
- Rebound directly into the back-handspring arch/hollow sequence.
- Do not show a generic tuck for the round-off.

## Beam: side aerial

Real phases from GymnasticsHQ and Balance Beam Situation:

- Mountain-climb entry: dominant leg in front, knees bent.
- Needle kick: drive the back leg up, push through the front leg.
- Upside-down straddle: cartwheel shape in the air, legs split wide, no hands.
- Landing: non-dominant leg in front, controlled lunge, chest up, arms by the ears.

Game translation:

- Start in a lunge on the beam.
- Show a needle kick, then an inverted straddle with legs straight and split.
- Land in a lunge with arms by the ears, then a balance/wobble beat.
- Keep the body long; no tuck.

## Beam: front aerial

Real phases from wikiHow:

- Start with arms by the ears and step into a lunge.
- Lower the shoulders, drive the back heel upward, swing the arms back.
- Lift hips and chest, push off the base leg.
- Keep the legs extended and split; rotate forward without hands.
- Land on the leading leg, trailing leg follows, arms circle by the ears.

Game translation:

- Lunge entry, arms by the ears.
- Forward rotation through a split/straddle shape, legs long.
- Land on the leading leg in a lunge, then settle.
- Keep the chest open and the arms by the ears.

## Vault: handspring tuck / layout

Real phases from The Gymnastics Guide:

- Run and hurdle; the board contact starts the vault.
- Pre-flight: tight, straight body from shoulders to feet, arms reaching toward the table.
- Support phase: hands contact the table, shoulders block, body passes through vertical.
- Post-flight: after the block, the body stays tight and straight; a layout remains stretched, a tuck brings the knees to the chest.
- Landing: chest and head up, controlled posture, feet together.

Game translation:

- Show the run, hurdle and springboard, then a table-contact/block pose with straight arms and an inverted/arched body.
- After the block, show a clear layout or tuck shape in the air.
- Land on the mat with a controlled two-foot landing.
- The current animation must add the table-contact beat; a run straight into a flip is not representative.

## High bar: flyaway

Real phases from Gym Drill Pro:

- Downswing near the lower vertical: perform a tap; a dismount tap is earlier than a regular tap.
- After the tap, the body is hollow with open shoulders and a neutral head.
- Release during the upswing when the body reaches horizontal or slightly above.
- During flight the body continues to rotate in a hollow shape.
- Before landing, extend to a stretched position.

Game translation:

- Hang, swing through the bottom, tap, then release as the body passes horizontal.
- Rotate backward in a hollow/layout shape; extend before landing.
- Land facing the bar with a controlled step or stick.
- If a tuck version is used, make it a tuck salto rather than a generic spin; the hollow release is the defining shape.

## High bar: Kovacs

Real phases from FIG, ScienceDirect/Loughborough and coaching summaries:

- A Kovacs is a release and regrasp skill on the horizontal bar.
- It starts from a backward giant (longswing).
- The gymnast releases, performs a backward somersault (the classic Kovacs is a double salto backward tucked) over the bar, and regrasps the bar.
- The regrasp window is small; success depends on release and regrasp timing.

Game translation:

- Show a backward giant swing, a release over the bar, a tucked double rotation, and a clear re-catch with extended arms.
- The animation should end hanging from the bar or in a controlled catch, not on the floor.
- Keep the bar visible through the flight so the over-and-back path reads.

## Trampoline: backflip

Real phases from wikiHow:

- Bounce and build controlled height.
- Learn a tuck jump and spotting.
- At the peak, pull the knees to the chest and grab them; the tuck drives rotation.
- Spot the trampoline as you come around.
- Open the tuck, extend the legs, and land with knees slightly bent.

Game translation:

- Show a vertical set with arms up, a tight tuck at the apex, rotation, an opening before landing, and a two-foot landing on the bed.
- The bed should visibly compress on takeoff and landing.

## Trampoline: frontflip

Real phases from wikiHow:

- Run or bounce into a punch; bring the feet together.
- Lift the arms by the ears and keep the core tight.
- Throw the arms forward and tuck the head/chest to start forward rotation.
- Grab the shins, rotate, then straighten out and push the legs down to land.
- Land with knees bent and arms up.

Game translation:

- Show a set, a forward tuck (or pike for a harder-looking frontflip), rotation, an opening, and a controlled landing.
- The frontflip should rotate in the opposite direction to the backflip and use a distinct forward tuck shape.

## Recommended implementation changes

1. Add readable shape poses: tight arch, hollow, lunge, needle kick, inverted straddle, table support, hollow release, catch, trampoline set and trampoline landing.
2. Replace tuck-only timelines:
   - Back handspring: arch → handstand → hollow → land.
   - Round-off: hurdle → needle/lunge → inverted straddle → snap-down → back handspring.
   - Side aerial: lunge → needle → inverted straddle → lunge land.
   - Front aerial: lunge → forward split rotation → lunge land.
   - Vault: run → board → table block → layout/tuck → land.
   - Flyaway: swing → tap → hollow release → extend → land.
   - Kovacs: giant → release → tucked double rotation over bar → catch.
   - Trampoline: set → tuck/pike rotation → open → land.
3. Add contact beats and effects: chalk puff at floor hand contact, table block flash, bar catch clang, trampoline bed compression.
4. Add a try-out mode that lets the player choose any apparatus and any move, or run a three-move apparatus routine, with no maths or spelling gate.

## Sources

- GymnasticsHQ, "How to Do a Back Handspring: Steps, Drills & Fixes", retrieved 2026-12-06: https://gymnasticshq.com/backhandspring/
- GymnasticsHQ, "How to Do a Roundoff: Step-by-Step Guide + Drills", retrieved 2026-12-06: https://gymnasticshq.com/how-to-do-a-roundoff/
- GymnasticsHQ, "How to Do an Aerial (Side Aerial) Step-by-Step for Gymnasts", retrieved 2026-12-06: https://gymnasticshq.com/how-to-do-an-aerial-cartwheel/
- Balance Beam Situation, "Side Aerial (Balance Beam)", retrieved 2026-12-06: https://balancebeamsituation.com/elite-skill-database/side-aerial-balance-beam/
- wikiHow (Tanya Berenson), "How to Do a Front Aerial", retrieved 2026-12-06: https://www.wikihow.com/Do-a-Front-Aerial
- The Gymnastics Guide, "5 Tips For a Stellar Handspring Vault", retrieved 2026-12-06: https://thegymnasticsguide.com/5-tips-for-a-stellar-handspring-vault/
- Gym Drill Pro, "Flyaway High Bar", retrieved 2026-12-06: http://gymdrills4profs.com/gymnastics-events/skill-drills-high-bar/gymnastics-high-bar-flyaway.php
- FIG, "Elements explained: The Kovacs on Horizontal Bar", retrieved 2026-12-06: https://www.gymnastics.sport/site/news/displaynews.php?idNews=2896
- ScienceDirect, "What governs successful performance of a complex whole body movement: The Kovacs release-regrasp on horizontal bar?", retrieved 2026-12-06: https://www.sciencedirect.com/science/article/abs/pii/S0021929016312271
- wikiHow (Trey Katz), "How to Backflip on a Trampoline", retrieved 2026-12-06: https://www.wikihow.com/Backflip-on-a-Trampoline
- wikiHow (Tanya Berenson), "How to Do a Frontflip (Beginners)", retrieved 2026-12-06: https://www.wikihow.com/Do-a-Frontflip-(Beginners)

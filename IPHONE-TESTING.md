# Real-iPhone checks before TestFlight

Everything below has been checked in a browser and in the iOS shell test
(`tests/ios-native-shell-e2e-test.mjs`). These are the things only a real
iPhone can show: how iOS treats touch, the screen, storage and the network.
Run them on the build you intend to send to TestFlight.

**Build.** Merge `claude/paths-simple` with `claude/ios-capacitor`, then
follow `IOS.md` on the iOS branch: `npm install`, `npm run build`,
`npx cap sync ios`, `npx cap open ios`, and run on the device from Xcode.
Test twice: once as a fresh install, and once installed over a build that
already holds data (two profiles, an archive, a running Forge Daily, and
Paths progress from 4.4.0), so the upgrade path is covered too. Running from
Xcode again updates the app in place and keeps its data.

Write down for each item: pass or fail, the iOS version and device, and what
happened if it failed.

## 1. The skill trees

- [ ] Every skill on each of the three trees opens with one tap, on the shape
      or on its name; nothing needs a second try.
- [ ] On the smallest phone you have (an SE if possible), a Path opens with the
      lowest skill you can mark in view, and the tree scrolls smoothly to the
      mastery skill at the top and back.
- [ ] A skill sheet scrolls on its own, its last line and "That's me now" clear
      of the home indicator; Close and a tap outside it both close it.
- [ ] Nothing moves: no fades, slides or pulses anywhere in Paths, with Reduce
      Motion on and off.
- [ ] The names under each skill are readable at arm's length, and the three
      Path colours are easy to tell apart.

## 2. No sound

- [ ] With music playing from another app, open Paths, mark a skill and read a
      passage: the music never pauses, ducks or stops. Forge plays no sound.

## 3. Offline

- [ ] Airplane mode, then a cold start: the app opens; Home, Today, the Daily
      Log and Paths all work.
- [ ] Offline: mark a skill, read a passage, save a Daily Log, and switch
      between Forge Daily and Everyday. Back online: nothing lost, nothing
      doubled.

## 4. Navigation and layout

- [ ] Back and Close in Paths, a skill sheet, the Guide and the Forge Daily
      note each go where expected; Paths returns to Home when closed.
- [ ] Today has no Paths row; the Home card opens the Path being grown.
- [ ] Nothing sits under the notch, the Dynamic Island or the home indicator:
      Home banners and their links, confirmation buttons, the Paths footer.
- [ ] Text at the largest Dynamic Type size, if the app follows it, still fits.

## 5. Persistence and the upgrade from 4.4.0

- [ ] Installed over 4.4.0 with Paths progress: every ability recognized
      before is still recognized, the techniques beneath it count too, and
      notes written before appear read-only under "Guide and notes".
- [ ] Deleting a note asks first; "Keep it" keeps it.
- [ ] Force-quit and reopen: recognized skills, the Path Home shows, the
      Everyday or Forge Daily choice, today's Daily Log and both profiles are
      all as they were.
- [ ] Restart the phone: the same.
- [ ] Export a backup from Settings (share sheet or Files), then import it:
      everything comes back, Paths and the Everyday choice included.

## 6. Everyday and Forge Daily

- [ ] A new profile chooses Everyday at first start; Today and the Daily Log
      work with no XP shown anywhere.
- [ ] Forge Daily with a Daily Log saved today, then Switch to Everyday: today's
      log is still there; Lifetime XP and rank haven't moved.
- [ ] Switch to Forge Daily: it starts today; the next switch back shows the
      date it opens again.
- [ ] On Forge Daily with XP Penalties on, opening a Path for the first time
      shows the note offering Switch to Everyday or Keep Forge Daily, explaining
      both choices; Switch to Everyday is the highlighted one.
- [ ] Forge Daily with some habits ticked, Switch to Everyday, then back to
      Forge Daily the same day: those habits show "Earned earlier today",
      ticking them again leaves Lifetime XP where it was, and a habit not yet
      done today still pays what its row says.
- [ ] Restore an archived challenge that ended a few days ago, from Forge
      Daily and from Everyday: the dialog warns how many days will count as
      missed before anything changes.
- [ ] Switching one profile leaves the other exactly as it was.
- [ ] Installed over existing data: a Forge Daily user sees only the new
      switch (on Home and in Settings); their XP, archives and notices are
      unchanged.

## Before TestFlight

Everyday ships in two steps (decision 6): the Everyday reader (Release 1, on
`claude/everyday-reader`) must reach every copy of the app before the choice
can. The iPhone app has not been released, so its first TestFlight build can
carry both; the web app should ship the reader first, then this.

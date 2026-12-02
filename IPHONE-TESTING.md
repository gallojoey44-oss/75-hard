# Real-iPhone checks before TestFlight

Everything below has been checked in a browser and in the iOS shell test
(`tests/ios-native-shell-e2e-test.mjs`). These are the things only a real
iPhone can show: how iOS treats timers, audio, the screen, storage and the
network. Run them on the build you intend to send to TestFlight.

**Build.** Merge `claude/paths-of-growth` with `claude/ios-capacitor`, then
follow `IOS.md` on the iOS branch: `npm install`, `npm run build`,
`npx cap sync ios`, `npx cap open ios`, and run on the device from Xcode.
Test twice: once as a fresh install, and once installed over a build that
already holds data (two profiles, an archive, a running Forge Daily), so the
upgrade path is covered too. Running from Xcode again updates the app in
place and keeps its data.

Write down for each item: pass or fail, the iOS version and device, and what
happened if it failed.

## 1. Timers in Paths sessions

- [ ] Start a 5-minute Calm Mind session. Lock the phone for 2 minutes, unlock:
      the clock shows the right time left (it runs on timestamps, not ticks).
- [ ] Send the app to the background for 3 minutes mid-session, come back: the
      time is right, and the session finishes when it should.
- [ ] Pause for a minute, resume: no time lost or gained.
- [ ] Let a session pass its length: the clock counts on (`+0:12`) with
      "Stay as long as you like", and Finish records it.
- [ ] A Wisdom reflection and a Recovery walk ("I'm back") behave the same way.
- [ ] Leaving a session in under 10 seconds records nothing.

## 2. Session audio

- [ ] Bell at the start and at the end, ringer on, volume up.
- [ ] **Silent switch on:** does the bell sound? Note what happens; iOS can
      mute web audio with the switch.
- [ ] With Bluetooth headphones connected.
- [ ] Bell turned off in the session: no sound at all.
- [ ] Music playing from another app: note whether the bell ducks, stops or
      mixes with it.
- [ ] The end bell when the app was in the background: note whether it rang,
      and whether anything plays late on return.

## 3. The screen during a session

- [ ] With Auto-Lock at 30 seconds, a running session keeps the screen on.
- [ ] After Finish (or Pause), the screen dims and locks normally again.

## 4. Offline

- [ ] Airplane mode, then a cold start: the app opens; Home, Today, the Daily
      Log and Paths all work.
- [ ] Offline: finish a Path practice, save a Daily Log, and switch between
      Forge Daily and Everyday. Back online: nothing lost, nothing doubled.

## 5. Navigation and layout

- [ ] Back and Close in Paths, the stage screen, the Forge Daily note and the
      switch confirmation each go where expected.
- [ ] Opening Paths from Home and from Today returns to the screen it was
      opened from.
- [ ] Nothing sits under the notch, the Dynamic Island or the home indicator:
      Home banners and their links, confirmation buttons, the session clock.
- [ ] The keyboard never covers the field being typed in (after-practice note,
      reflections, a moment).
- [ ] Text at the largest Dynamic Type size, if the app follows it, still fits.

## 6. Persistence

- [ ] Force-quit and reopen: Paths (focus, stage, abilities, notes, moments),
      the Everyday or Forge Daily choice, today's Daily Log and both profiles
      are all as they were.
- [ ] Restart the phone: the same.
- [ ] Export a backup from Settings (share sheet or Files), then import it:
      everything comes back, Paths and the Everyday choice included.

## 7. Everyday and Forge Daily

- [ ] A new profile chooses Everyday at first start; Today and the Daily Log
      work with no XP shown anywhere.
- [ ] Forge Daily with a Daily Log saved today, then Switch to Everyday: today's
      log is still there; Lifetime XP and rank haven't moved.
- [ ] Switch to Forge Daily: it starts today; the next switch back shows the
      date it opens again.
- [ ] On Forge Daily with XP Penalties on, the first Path practice shows the
      note offering Switch to Everyday or Keep Forge Daily.
- [ ] Forge Daily with some habits ticked, Switch to Everyday, then back to
      Forge Daily the same day: those habits show "Earned earlier today",
      ticking them again leaves Lifetime XP where it was, and a habit not yet
      done today still pays what its row says.
- [ ] Restore an archived challenge that ended a few days ago, from Forge
      Daily and from Everyday: the dialog warns how many days will count as
      missed before anything changes.
- [ ] The Forge Daily note before a first Path practice explains both
      choices; Switch to Everyday is the highlighted one.
- [ ] Switching one profile leaves the other exactly as it was.
- [ ] Installed over existing data: a Forge Daily user sees only the new
      switch (on Home and in Settings); their XP, archives and notices are
      unchanged.

## Before TestFlight

Everyday ships in two steps (decision 6): the Everyday reader (Release 1, on
`claude/everyday-reader`) must reach every copy of the app before the choice
can. The iPhone app has not been released, so its first TestFlight build can
carry both; the web app should ship the reader first, then this.

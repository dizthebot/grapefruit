# Device harness

These two small apps provide deterministic behavior for IGF hooks that need exact
inputs or an app control channel. General device smoke tests can attach to an
existing app. Unity coverage uses the pinned Decantra APK and IPA in the root
`test:unity` scripts; no Unity fixture is built here.

- `apps/android`: Kotlin and native Android app, package `dev.igf.harness.android`
- `apps/ios`: Swift and Objective-C iOS app, bundle `dev.igf.harness.ios`

The runner launches the IGF server from this checkout, connects to `/session`,
triggers app cases over a local WebSocket, and writes JSON and JUnit results.
It requires a device or simulator with Frida, plus the Android or Xcode toolchain
for the platform under test. This harness is opt-in: root setup, `npm test`,
package builds, and GitHub Actions do not install or run it. Run `npm run setup`
at the repository root before a manual harness run.

```sh
npm ci --prefix tests/harness
npm --prefix tests/harness run type
npm --prefix tests/harness run build:android
npm --prefix tests/harness run harness -- --platform android --android-serial SERIAL
```

For iOS, build and run only that platform:

```sh
npm --prefix tests/harness run build:ios
npm --prefix tests/harness run harness -- --platform ios --ios-udid UDID
```

Install the built app before running the harness. Android builds at
`tests/harness/apps/android/app/build/outputs/apk/debug/app-debug.apk`.
For iOS, install the built `IGFHarness.app` on a simulator, or sign it for a device.
The runner starts the app but does not install it. `--target device` selects a physical device; otherwise the runner uses
an Android emulator or iOS simulator. `--cases android.hook.crypto` selects one
case, and a trailing `*` selects a case prefix. Results go to
`tests/harness/artifacts/` by default.

The source was moved from `ChiChou/igf-lab` at commit
`4fe88a01aa239c7bd1a0502ace129021022daaeb`. This directory retains its MIT
license. Placeholder addon plans were omitted. Use pinned prebuilt applications
for broad runtime coverage and add code here only when a deterministic behavior
cannot be reproduced with one.

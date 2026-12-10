# Releasing

## Once: the update signing key

Updates from 1.1 on are only installed if they are signed with the project's key. The **public** key is in `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`); the **private** key never goes in the repository.

1. On your PC, in the project folder:
   ```sh
   npx tauri signer generate -w "$env:USERPROFILE\.tauri\poe2-flip-desk.key"
   ```
   Choose a password. Keep the `.key` file and the password safe (a password manager is ideal): without them you can't publish updates that installed apps accept.
2. On GitHub: **Settings → Secrets and variables → Actions → New repository secret**:
   - `TAURI_SIGNING_PRIVATE_KEY`: the contents of `poe2-flip-desk.key`
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the password
3. Put the public key (the contents of `poe2-flip-desk.key.pub`) in `src-tauri/tauri.conf.json` → `plugins.updater.pubkey`, and commit it.

A tag build stops with a clear message if the public key is missing, and signing fails without the secrets.

## Each release

1. Set the version in `package.json` (e.g. `1.1.0`) and merge to `main`.
2. Publish: **Releases → Draft a new release → Choose a tag →** `v1.1.0` **→ Create new tag → Publish release** (or `git tag v1.1.0 && git push origin v1.1.0`).
3. About 20 minutes later the workflow has attached:
   - `PoE2-Flip-Desk-Setup-1.1.0.exe` and `.sha256` (the names 1.0.x's updater looks for)
   - `PoE2-Flip-Desk-Setup-1.1.0.exe.sig` and `latest.json` (what 1.1's updater checks)

The tag and `package.json` must agree, or the build stops.

## How 1.0.x moves to 1.1

1.0.5's updater finds `PoE2-Flip-Desk-Setup-1.1.0.exe` and its checksum on the latest release and runs it quietly. The installer (`src-tauri/windows/hooks.nsh`) waits for 1.0.5 to close, removes it (your data folder is not touched), installs 1.1 and, after *Restart now*, opens it. On first start 1.1 imports the 1.0.x files from the data folder.

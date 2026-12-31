# Architecture

AlterSend is a monorepo with three apps (desktop, mobile, web) and five shared packages (core, drive, domain, components, locales). On desktop and mobile, all P2P networking runs in a Bare worklet process, isolated from both the UI and the host runtime.

## Repository layout

```
apps/
  desktop/          Electron app (macOS, Windows, Linux)
  mobile/           React Native / Expo app (iOS, Android)
  web/              Browser receiver
packages/
  core/             P2P protocol — Hyperswarm, transfer orchestration, device pairing, RPC
  drive/            Chunked file transfer — fixed chunks, pread/pwrite, resume
  domain/           State management — Zustand store, reducers, business logic
  components/       Shared UI — React Strict DOM components, Tailwind tokens
  locales/          Shared locale metadata, i18next setup, and catalogs
```

## Data flow

```
┌─────────────────────────────────────────────────────────────┐
│  App layer (desktop renderer / React Native)                │
│  React UI + pages; reads domain store; dispatches commands  │
└──────────────────────┬──────────────────────────────────────┘
                       │ typed RPC (commands / events)
┌──────────────────────▼──────────────────────────────────────┐
│  Domain layer  (packages/domain)                            │
│  Zustand store + reducer; send/receive view models          │
└──────────────────────┬──────────────────────────────────────┘
                       │ IPC / RPC bridge
┌──────────────────────▼──────────────────────────────────────┐
│  Core worklet  (packages/core) — separate Bare process      │
│  TransferOrchestrator (lifecycle + state); swarm; RPC server│
└──────────────────────┬──────────────────────────────────────┘
                       │ Hyperswarm (DHT + noise encryption)
              Peer-to-peer network
```

## Packages

### `packages/core`

The protocol layer, running entirely inside a **Bare worklet** (a lightweight JS runtime spawned by the host) so P2P networking is isolated from Electron / React Native.

- `worklet/index.ts` — entrypoint; wires Bare IPC → RPC server → orchestrator
- `worklet/transfer/orchestrator.ts` — top-level coordinator; owns session lifecycle + state, composes the subsystems below
- `worklet/transfer/swarm.ts` — `TransferSwarm`: peer connectivity, per-peer control channels
- `worklet/transfer/drive.ts` — the `@altersend/drive` chunk channel over Protomux; the only transfer path
- `worklet/transfer/control-channel.ts` — per-peer control messages (offers, requests, progress, cancel)
- `worklet/transfer/sender.ts` / `receiver.ts` — sender describes files on disk and serves chunks from them; receiver opens a drive channel per file and writes chunks straight to the target
- `worklet/transfer/topic-auth.ts` / `peer-auth.ts` — the join-code proof, and who has given it (see [Topic authentication](#topic-authentication))
- `worklet/transfer/download-sources.ts` — whether a file comes from the sender or from its online copy, and the switch between them
- `worklet/seed/seed-coordinator.ts` — uploading, resuming and deleting the online copy of a share
- `worklet/relay/config.ts` / `conf.ts` — relay state + `relayThrough`; relay list from a signed DHT record (see [Relay fallback](#relay-fallback))
- `worklet/relay/announce.ts` / `upgradeWebRelay.ts` — present a signed cap token to a relay (see [Relay fallback](#relay-fallback))
- `worklet/identity/device-identity-store.ts` — the stable device keypair, sealed in the OS keychain (see [Pairing](#remembered-devices--pairing))
- `worklet/peers/*` — `RememberedPeerStore`, `PairingCoordinator`, `DiscoveryCoordinator`, `RecognitionCoordinator`, `RememberCoordinator`
- `worklet/rpc/*` — RPC server + canonical command/reply protocol; `client/worker-client.ts` is the host-side typed client

### `packages/drive`

The chunked file-transfer engine, independent of Hyperswarm and Hyperdrive. The sender `pread`s fixed-size chunks and the receiver `pwrite`s them at their offset, so neither side keeps a second copy on disk; a resume bitmap picks up an interrupted transfer where it stopped.

It runs over a caller-supplied `DriveChannel` rather than owning a socket (core supplies a Protomux channel today), so it stays transport-agnostic. `DiskReader` / `DiskWriter` are the Bare adapters; the root export is fs-free so the engine also runs in a browser. Wire protocol: `packages/drive/README.md`.

### `packages/domain`

State and business logic, shared across desktop and mobile.

- `transfer/store.ts` — Zustand store
- `transfer/reducer.ts` — pure reducer (all state transitions)
- `transfer/binding.ts` — `bindTransferApi()` wires the store to the core worklet
- `send/` / `receive/` — page view models and join-code logic

### `packages/components`

Shared React components in **React Strict DOM** (web + native) with Tailwind tokens; developed in Storybook.

### `packages/locales`

Locale metadata, preference resolution, i18next setup, and bundled catalogs for 13 locales. The active locale resolves from the user's preference, then system locale, then `en-US`. See [i18n.md](i18n.md).

## Transfer flow

1. **Sender** opens the share screen → the worklet generates a single-use topic: a random 32-byte key, hex-encoded to a 64-char join code, displayed as QR / `altersend://join/<topic>`.
2. **Receiver** scans or types the code → domain validates and extracts the topic, passes it to core.
3. Both sides join the Hyperswarm topic; on connection they open control and drive channels over the noise-encrypted socket.
4. **Topic authentication** — each side challenges the other to prove it holds the join code: the sender releases offers only to a proven receiver, and the receiver accepts offers only from a proven sender. See [Topic authentication](#topic-authentication).
5. Sender broadcasts a `transfer-ready` message with file offers.
6. Receiver requests each file over a `@altersend/drive` chunk channel, streaming chunks straight to disk. Progress flows back over the control channel → RPC → domain → UI.

A peer that does not speak the drive protocol (AlterSend 1.6 or older) fails the download with an "update AlterSend" message. New transfer work belongs in `packages/drive`.

A transfer is capped at **10,000 files** (`MAX_FILES_PER_TRANSFER`, validated in `control-validation.ts`); the send UI blocks earlier with a "zip them" hint. The whole offer list goes in one message on the single worklet thread, so huge counts would choke it.

## Topic authentication

The DHT **discovery topic** is only a hash — observable on the network, and (for the browser receiver) also routed through the public [hyperswarm-dht-relay](https://github.com/holepunchto/hyperswarm-dht-relay). Knowing it must not be enough to receive files; a peer has to prove it holds the actual **join code**.

Authentication is mutual. On connect, each side sends a random `challenge` nonce; the other replies with `topicProof(joinCode, nonce, handshakeHash, role)` — a BLAKE2b hash over a context string, the prover's role, the code, the Noise handshake hash and the nonce (`worklet/transfer/topic-auth.ts`). The join code never crosses the wire.

The handshake hash ties a proof to one connection, so a peer that only knows the discovery topic can't get a proof from one side and replay it to the other. The role tag stops a proof being reflected back as the opposite role.

On the sender, a valid receiver proof releases the offers (even if late) and is required to serve a file — `serve()` refuses a download request from an unauthenticated peer, so reaching the topic is not enough even if a file id leaks. A wrong proof drops the connection. A peer silent past 10 s isn't dropped — it's flagged **"Update to connect"** (`peer-unauthenticated`) and can still auth late (`peer-authenticated` clears it), so a busy sender never aborts a legit receiver.

On the receiver, `transfer-start`, `transfer-ready` and `session-end` are dropped unless they come from a peer that proved it is the sender, so an unproven peer can't inject offers or end the session. Download progress is only reported back to proven peers, and `pairing-info` / `remember-vote` are only accepted from them. The browser receiver applies the same rule and tries every peer the lookup returns until one proves it is the sender.

Challenges and proofs carry `authVersion: 2`. For the transition, a sender still accepts the old unbound `legacyTopicProof` from a reply with no `authVersion`, so updated senders can still send to old apps and the old web receiver. This adds no exposure: only old clients ever produce that proof, so relaying one only works against a session whose receiver hasn't updated, which was already exposed. The reverse doesn't work: a new receiver won't answer an old sender's challenge, because answering any challenge without the connection binding is what made old receivers usable for relaying proofs. Remove `legacyTopicProof` once old clients have aged out.

## Relay fallback

Most transfers connect directly via hole-punching. When two peers can't reach each other — typically both behind symmetric NAT (e.g. both on a VPN) — the transfer falls back to a **blind relay**: a public server that pairs the peers and forwards their already-encrypted UDX stream, never holding the keys to decrypt it.

- **Engagement** — `relay/config.ts` exposes `relayThrough`: when enabled, it offers the relay once hole-punching to a peer has failed or when the local NAT is randomized, and the connection upgrades to direct if a punch lands.
- **Discovery** — the relay key isn't baked in. `relay/conf.ts` reads the relay list from a signed DHT **mutable record** (public key injected at build via `--relay-conf-pubkey`), so relays rotate with no app release. Fetched lazily once the relay is enabled, with bounded retry (the worklet keeps no persistent core storage, so a hypercore won't do).
- **Classification** — `TransferSwarm.classifyConnection` matches a peer's `remoteHost` against known relay hosts and emits a per-peer `connection-type` (`direct` / `relay` / `own-relay`), keyed per sender; the UI shows **Connected** vs **Connected via relay**.
- **Caps** — a relay caps how much a session forwards. A sender raises its own cap with a short-lived token signed by the entitlement service and verified against the relay's public key: `relay/announce.ts` sends it over a protomux `altersend-pro` channel, and `config.ts` releases it only while sending and only to a key from the signed relay list. A browser receiver asks its sender for the upgrade via the `web-relay` control message; `upgradeWebRelay.ts` dials the relay to announce it. Enforced relay-side.

The app is only ever a relay _client_ — it holds the relay's public key and address, never a secret.

## Browser receiver

`apps/web` is a receive-only client that runs in a plain browser — no install. It reuses the same transfer engine (`@altersend/drive` over Protomux) and the [topic-authentication](#topic-authentication) handshake; the only thing that differs is how it reaches the DHT.

A browser can't speak the UDP-based DHT directly, so it tunnels DHT operations over a WebSocket to a **hyperswarm-dht-relay**. The relay is **non-custodial** (`{ custodial: false }`): the browser generates and keeps its own keypair, so the relay only proxies traffic and the peer connection stays Noise-encrypted end to end — the relay is blind to content, exactly like the native blind relay.

Four dht-relays are available — `relay.altersend.com`, `relay-sg.altersend.com`, `relay-in.altersend.com` and `relay-us.altersend.com`. On startup the client opens a socket to all of them and keeps whichever connects first (`fastestRelay`), so it still connects if one is down. From there it looks up the sender's discovery key, connects, authenticates, and streams chunks into a browser download sink (`apps/web/src/transfer/relay.ts`). Relay hosts can be overridden in dev with `VITE_RELAY_URL`.

## Files that stay online

A sender with Pro can upload a share so it can be downloaded after the app is closed. The upload goes to a **seeder**: an always-on peer that stores ciphertext and serves it over the same drive protocol. The app dials it by public key. The default is AlterSend's own seeder (`DEFAULT_SEEDER_KEY` in `seed/config.ts`); a build can name another one with `SEEDER_PUBKEY`, passed on as `--seeder-pubkey`.

- **What the seeder gets** — `discoveryKey(topic)`, the number of days (1 or 7), blob ids and sizes, and the encrypted blobs. Never the topic, which every key is derived from. It can see how many files there are, how big they are and when they are fetched. It cannot read the files, their names or text snippets.
- **Files** — `transfer/crypto/` encrypts each file with AES-256-CTR under a key derived from the topic, the file id and a random salt. The sender keeps a BLAKE2b digest of every encrypted chunk.
- **Manifest** — names, sizes, text snippets, salts, chunk digests and the expiry are sealed with ChaCha20-Poly1305 under a key derived from the topic (`seed/manifest.ts`). A manifest that doesn't open with the join code is ignored.
- **Receiving** — the seeder can't answer the topic challenge, because it doesn't know the join code. Opening the manifest is what proves the offer came from someone who does, and each chunk is checked against its digest before it is written. The app prefers a live sender and switches to the seeder when the sender leaves. Once an upload is done, the sender tells everyone connected (`online-copy`), so they look the topic up again and find the seeder. The browser receiver runs the same code through `@altersend/core/seeded` and takes whichever of the two answers first.
- **Sending side** — the sender recognizes the seeder only by the serving key it got over the upload connection, which is dialed by the configured public key, and doesn't list it as a device. A peer that merely claims to be one is treated like any other.
- **Expiry** — the seeder deletes a share when it expires. The sender can delete it earlier, from the share screen or from the Shared list.
- **Shared list** — the sending device keeps its own list of online links (topic, first file name, counts, size, expiry; nothing from text snippets) and drops entries as they expire. The seeder can't provide one, because it never learns the topics. Deleting works after the session has ended.
- **Unfinished uploads** — until an upload is done, the sending device keeps what it needs to go on after a restart: the join code, the file paths, the text snippets and the salt (`seed/held-upload.ts`). The entry is removed when the upload is done, cancelled or a day old.
- **Relay limits** — the seeder announces browser downloads of its links to the web relay, which lifts the free cap for whoever opens them.

Anyone who knows the discovery key can fetch the ciphertext, so the encryption protects the files, not the reachability of the topic.

## Remembered devices & pairing

You can **pair** devices you trust to send to them later without a code. This lives in the worklet (`peers/*` + `identity/`) across three Hyperswarm instances:

| Swarm                                  | Lifetime        | Transport key           | Purpose                                          |
| -------------------------------------- | --------------- | ----------------------- | ------------------------------------------------ |
| **Transfer** (`TransferSwarm`)         | per session     | fresh per-topic keypair | the file transfer (join-code flow above)         |
| **Pairing** (`PairingCoordinator`)     | per app session | per-topic keypair       | the QR / code pairing handshake                  |
| **Discovery** (`DiscoveryCoordinator`) | persistent      | the **device keypair**  | background links to remembered devices + invites |

- **Device identity** — each install has a stable Ed25519 keypair (`DeviceIdentityStore`); the secret is sealed in the OS keychain (desktop `safeStorage`, mobile `expo-secure-store`) and injected at startup, only the public key persists.
- **Pairing** — the QR opens a pairing swarm on a fresh topic; both sides exchange a signed `pairing-info` (pubkey + name, signed over the noise handshake so it can't be relayed) and vote to remember each other, deriving a shared rendezvous topic. A live transfer peer can pair via the "Pair" button (`RememberCoordinator`).
- **Discovery & invites** — the discovery swarm uses the device keypair, firewalled to remembered pubkeys, keeping background links to paired devices. To send without a code you "invite" one: the worklet joins its rendezvous topic and sends an invite it can accept.
- **Recognition (privacy)** — to badge an already-paired peer without revealing identity, each side sends only a **signature** over the handshake (no pubkey/name); the receiver matches it against its own remembered devices. A non-paired peer learns nothing.
- **Persistence** — a transfer between two devices keeps nothing on disk beyond the file being written and its per-topic keypair; device identity and the remembered-peer list persist. Shares that [stay online](#files-that-stay-online) keep a little more.

## IPC bridge (desktop)

```
Renderer → preload.cjs (contextBridge) → main process → Bare worklet IPC
Bare worklet → IPC → main process → preload.cjs → Renderer (events)
```

All IPC messages are typed via `packages/core/src/worklet/rpc/protocol.ts`.

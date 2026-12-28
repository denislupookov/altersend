# Keep files online

Files normally go straight from one device to the other, so a share works only while the sender has AlterSend open.

With **Keep files online**, the app also uploads an encrypted copy to a storage server, which keeps it in Cloudflare R2. People can download it until it expires, even when the sender's computer is off.

## Where the files go

```mermaid
flowchart LR
  A["Sender's app<br/>encrypts"] -->|"Noise over UDP"| S["Storage server"]
  S <-->|HTTPS| R[("Cloudflare R2")]
  S -->|"Noise over UDP"| B["Receiver's app<br/>decrypts"]
  S -->|UDP| W["Web relay"]
  W -->|WebSocket| C["Receiver's browser<br/>decrypts"]
```

1. **Encrypt.** The sender's app encrypts each file on the device. Every file has its own key, made from the share code and a random value. File names and text snippets go into a file list, which is encrypted too.
2. **Upload.** The app connects to the storage server and sends the encrypted files in chunks of 64 KB to 4 MB, then the file list.
3. **Store.** The server passes the data on to R2 in parts of at least 5 MB. It keeps no copy on its own disk.
4. **Announce.** The server announces the share on the same network (DHT) where devices find each other. That's why the code, link and QR code stay the same.
5. **Download.** The receiver finds the sender, the server or both. The app takes the files from the sender while they're online, and from the server when they're not. The browser uses whichever answers first.
6. **Decrypt.** The receiver's device checks every chunk from the server against the file list, decrypts it and saves the file.
7. **Delete.** When the share expires or the sender deletes the online copy, the server removes it from R2. After that, the code, link and QR code work only while the sender is sharing from their device.

Only the storage server talks to R2. The apps and the browser never get an R2 link.

## How the data travels

The files stay encrypted the whole way. Each connection adds its own encryption on top.

| From → to                   | Connection                                                                   | Encryption of the connection          |
| --------------------------- | ---------------------------------------------------------------------------- | ------------------------------------- |
| Sender's app → server       | Direct, over UDP (HyperDHT)                                                  | Noise                                 |
| Server ↔ R2                 | S3 API over HTTPS                                                            | TLS                                   |
| Server → receiver's app     | The same as between two devices: direct over UDP, or through the blind relay | Noise                                 |
| Server → receiver's browser | Through the web relay, because browsers can't use UDP directly               | Noise, from the server to the browser |

## What is stored in R2

| Stored                                                                                         | Can the server read it?                                              |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| The files                                                                                      | No, encrypted with AES-256-CTR                                       |
| The file list: names, text snippets and a checksum for every chunk                             | No, encrypted with ChaCha20-Poly1305                                 |
| A small record: file sizes, dates, account tier, hashes of the share code and the account code | Yes, it needs this to find the share, know whose it is and delete it |

The servers also see when files are downloaded and from which network address.

The storage server never gets the share code or link, only a one-way hash of the code. The hash is enough to find the share but not to decrypt it. In a link, the code comes after the `#`, and browsers don't send that part to any server.

That's also why the code or link can be copied only on the device that made the share. The sender's other devices can list the online copy and delete it.

Anyone with the link or code can open the files, so send it only to people you trust.

## If something interrupts it

- **The connection drops during the upload:** it continues when the sender is back online.
- **The sender closes the app during the upload:** the server holds the finished part for a limited time. If the sender resumes in that time, only the rest is sent.
- **The sender goes offline during a download:** the receiver's app continues from the server with the missing chunks.

## Where the code is

- [`packages/core/src/worklet/seed`](../packages/core/src/worklet/seed): uploading, resuming, deleting and opening the stored copy
- [`packages/core/src/worklet/transfer/crypto`](../packages/core/src/worklet/transfer/crypto): encryption and the check on every chunk
- [`packages/domain/src/links`](../packages/domain/src/links): the Shared list and upload state in the apps
- [`apps/web/src/transfer`](../apps/web/src/transfer): receiving in the browser

In the code, the storage server is called the **seeder**. The keys and messages are described in [architecture.md](architecture.md#files-that-stay-online).

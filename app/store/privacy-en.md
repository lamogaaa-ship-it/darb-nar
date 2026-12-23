# Privacy Policy: "Darb Nar" (ضرب نار)

Last updated: 22 December 2026 · Game version 0.9.4
Developer: **[developer name: to be filled by the owner]** · Contact: **[contact email: to be filled by the owner]**

> Review note (remove before publishing): every statement was checked against the code on 22 Dec 2026. Text in [ ] must be filled by the owner. Open questions are at the end of `s14-store.md`.

## Summary
- **Camera images never leave your phone.** The game analyses them on the device to know who you are aiming at. They are not sent to anyone or to any server.
- **No accounts, no sign-in.**
- **No ads, no tracking or analytics, no microphone, no location, no contacts.**
- What other players in your room receive: your display name and some numbers needed for the match (below).

## 1. What the game asks your phone for
| Permission | Why | What happens |
|---|---|---|
| **Camera** | The game is played through the camera: it shows your friends and where you aim | Images are processed on the device and discarded from memory. They are only stored if you record a clip or photo yourself (below). Never sent |
| **Motion sensors** (gyroscope, compass) | To aim your weapon and know where you are facing | Computed on the device. Your phone's heading is sent to players in your room (section 2) |
| **Local network** (iPhone) | So phones on the same Wi‑Fi can connect directly | Only during a match |
| **Add to Photos** ("save to photos") | If you tap "save to photos" on a clip or photo from the game | The game only adds items; it does not read your photos. On Android 9 and older a storage permission is requested for the same reason |
| Vibration | Hit feedback | No data |

**Recording clips and photos (if the feature is on in your build):** a clip is made of the game image (which includes what the camera sees) and the sound the game plays. It is held in the game's memory until you save it or close the game, and the "last 15 seconds" buffer is dropped from memory as it ages. It is written to your Photos only when you tap "save to photos". **It is never sent anywhere unless you share it yourself** through the phone's share sheet. If you film other people, that is your responsibility towards them.

## 2. What other players in the same room receive
Matches run between phones directly. The room creator's phone acts as referee: it receives from everyone and relays. What is sent:
- **Your name** (up to 16 characters, chosen by you), team, optional marker, and your chosen weapon and gear.
- **Clothing-colour distribution numbers**: numbers only, describing the colour of the upper and lower part of clothing, used to tell players apart. No image, face or features. The game **does not recognise faces or identify people**.
- Your phone's heading (compass and tilt) and amount of movement, your shots, hits and match results, and your step count when loot is enabled.
- If you start recording a clip, other players get a **digital "recording" indicator** only.
- **No images, video or audio are sent in a room.**
Other players see your name during the match. Use any name you like.

## 3. External servers the game contacts
- **PeerJS connection server (`0.peerjs.com`)**: connects your phone to the room creator at the start. **It sees your IP address and the room code** while connecting. After that the match runs directly between phones; match content does not pass through it.
- **STUN and TURN servers** (Google STUN `stun.l.google.com`; PeerJS TURN `turn:eu-0/us-0.turn.peerjs.com`): help phones find each other. If a direct connection fails, a TURN server relays the (encrypted) connection and **also sees your IP address**.
- **Game website (GitHub Pages)**: the web version is served from it, and both the app and the web version fetch a small settings file (`flags.json`, a request to the same site) every time they open, so we can switch off a faulty feature or request an update. Like any website it sees your IP address and User-Agent in its normal logs. **No data about you is sent with that request.**
The game itself does not store any IP address. What these services retain is governed by their own policies: [PeerJS](https://peerjs.com) · [Google](https://policies.google.com/privacy) · [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

## 4. What is stored on your phone (and stays there)
Your name, marker, best score and last match; screen, button, sound and hint settings; the **graphics quality** the game picked for your phone; your chosen gear (weapon, outfit, attachments); your **saved look** (image tone, reticle style, weapon attachments); "tutorial seen" flags and the "why this permission?" screens you have seen; and a copy of the last settings file (up to 7 days). Also:
- **The camera you picked** (an identifier the browser or system gives to the camera on your phone; it stays on your phone and is never sent) so we can open the same camera next time.
- **Person-detection file cache**: the model files that run the camera detection are downloaded once and kept on your phone (Cache API) so the game opens faster. These are the game's own files, not data from you.
- **Results of the experimental labs** (torch and models labs): performance measurements on your phone, stored only there.
- **Steps lab**: reads the motion sensor during the test and shows the numbers on screen. Nothing is stored or sent unless **you** copy the report by hand.
- **Session data (sessionStorage)**: `dn-heal` (the game version when it repairs itself) and `dn-upd` (a one-update-attempt flag). Cleared when the tab or app closes.
- **Local error log**: the last 50 error events (time, screen, game version, platform: app or link, operating system and browser version, a short message with links, e-mail addresses and room numbers removed), capped at 12 KB. The log **is never sent automatically**: if something goes wrong you can tap "Copy error report" in Settings and send it to us yourself.
Clearing the game's data or uninstalling removes all of it.

## 5. Android: "Space lab" (experimental)
On Android and iPhone (inside the app only), an experimental page uses phone motion tracking in space: Google Play Services for AR (ARCore) on Android and Apple ARKit on iPhone. The camera is processed on the device and is never sent. **This application runs on Google Play Services for AR (ARCore), which is provided by Google and governed by the [Google Privacy Policy](https://policies.google.com/privacy).** This page is not part of normal play, and we do not use Cloud Anchors or the Geospatial API.

## 6. Children
The game is not directed at children under [age: to be set by the owner from the rating questionnaire result]. The game collects no personal data from any user other than the name the player types, which is shown to those in the room.

## 7. Your rights
We hold no account and no data about you on our side, so there is nothing for us to delete. Data on your phone can be removed from your phone's settings (clear app data) or by uninstalling. Questions: [contact email above].

## 8. Changes
If what is collected or sent changes, this policy and its date above are updated before the version ships.

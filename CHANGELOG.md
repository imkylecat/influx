# Changelog

All notable changes to Influx are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.9.1] - 2026-12-21

### Fixed

- Updated the patch signatures for the current Fluxer version.

## [0.9.0] - 2026-12-18

### Added

- CopyUserMention plugin: adds Copy mention to the user menu.
- SplitLargeMessages plugin: sends long messages in several parts instead of blocking them.
- Optional daily anonymous usage analytics.

### Fixed

- The browser extension now works on fluxer.com.

## [0.8.4] - 2026-12-18

### Changed

- Updated dependencies.

### Fixed

- Updated the patch signatures for the current Fluxer version.

## [0.8.3] - 2026-12-01

### Fixed

- Fixed a crash when opening settings in the desktop app.

## [0.8.2] - 2026-12-01

### Fixed

- Fixed a crash when opening settings.

## [0.8.1] - 2026-12-01

### Fixed

- Updated the patch signatures of all plugins for the current Fluxer version.

## [0.8.0] - 2026-10-28

### Removed

- NoBlockedMessages plugin. Fluxer can now hide messages from blocked users itself: turn on "Hide
  messages from blocked users" in Advanced settings.

### Fixed

- Updated the patch signatures of all plugins for the current Fluxer version.
- AnonymizeFileNames also renames files you send at once by holding Shift while you drop them.
- MessageLinkEmbeds no longer previews messages from age-restricted channels you haven't agreed to
  view.
- RelationshipNotifier no longer says you were removed from a server when you stop previewing it.
- PlatformIndicators keeps updating someone's status after you close their profile.

## [0.7.5] - 2026-10-25

### Changed

- Plugins are less likely to break when Fluxer updates.

### Fixed

- The Influx settings pages are no longer blank.

## [0.7.4] - 2026-10-25

### Changed

- Updated dependencies.

### Fixed

- Updated the patch signatures of all plugins for the current Fluxer version.

## [0.7.3] - 2026-10-11

### Fixed

- Updated the patch signature of BetterFolders for the current Fluxer version.

## [0.7.2] - 2026-10-10

### Changed

- The Influx Contributor badge has a new look.

### Fixed

- Updated the patch signatures of plugins, including InfluxSettings, for the current Fluxer version.
- The search box and the filter on the Plugins page sit on one line again.

## [0.7.1] - 2026-10-10

### Fixed

- Influx loads again in the new Fluxer Canary desktop app.
- Influx stays installed on macOS when Fluxer updates itself.

## [0.7.0] - 2026-10-08

### Added

- UwUifier plugin: adds a /uwuify command that uwuifies your message.
- UserMessagesPronouns plugin: shows people's pronouns next to their messages in chat.
- FakeExpressions plugin: lets you use emojis and stickers from other servers, and in direct
  messages, without Plutonium. They're sent as image links, and shown as real emojis and stickers
  to people with the plugin.

### Fixed

- Influx stays installed on Windows when Fluxer installs a downloaded update as it starts.

## [0.6.0] - 2026-10-04

### Added

- Influx stays installed when Fluxer updates itself on Windows and macOS, so there's no need to run
  the installer again.
- CallTimer plugin: shows how long you've been in a call, in the voice panel and next to your voice
  channel in the channel list.
- BetterFolders plugin: shows the servers of open folders on a dedicated sidebar next to the server
  list.
- UserVoiceShow plugin: shows an indicator when a user is in a voice channel, in profiles, the
  member, direct message and friends lists, and messages. Hover it to see the channel and who is in
  it, click it to open the channel, and double-click it to join.

## [0.5.0] - 2026-10-02

### Added

- PlatformIndicators plugin: shows whether people are on mobile or on desktop or web, with an icon
  colored by their status.

## [0.4.1] - 2026-10-02

### Added

- SendConfirmation blocks messages to one more known honeypot channel.

### Fixed

- The patch replacement signatures for ContributorBadges and MessageLogger changed in a Fluxer
  update.

## [0.4.0] - 2026-09-28

### Added

- ForceFlags adds "Force flags" to user menus and "Force features" to server menus. Click a flag or
  feature to force it on or off, and click it again to undo. Changes apply without reloading Fluxer.
- The Influx and Plugins tabs appear in the menu that opens when you right-click the settings
  button.
- MessageLogger keeps deleted messages and edit history after Fluxer restarts. They're saved on
  this device, and removed when you turn off "Save logs".
- LocalNotes shows the local note on user profiles, under Fluxer's own note. Click it to write or
  change the note.
- RelationshipNotifier notifies you when you're removed from a group chat, including while Fluxer
  was closed.
- KeywordNotify can ignore chosen user, channel and server IDs.
- SendConfirmation can ask before you send in any channel of chosen servers.
- SilentTyping can still show that you're typing in chosen channels. Its chat bar button shows when
  the channel you're in is one of them.

### Changed

- The Influx and Plugins tabs use Fluxer's own section headings, search field and compact filter.
  The link to all releases sits in the Updates description.
- Plugin settings have sentence-case names, such as "Log deletes", and every description is the
  same size.
- MessageLogger's and LocalNotes' menu items have icons, like the rest of Fluxer's menus.

### Fixed

- MessageLogger showed deleted messages in white text instead of red, and turned default avatars
  black.

## [0.3.0] - 2026-09-27

### Added

- SendConfirmation plugin: asks before you send in chosen channels, or in every channel. It also
  blocks messages to known honeypot channels unless you turn that off.
- LocalNotes plugin: adds "Local note" to user menus, where you can write, change or delete a
  private note about someone. Notes stay on this device and are kept separately for each account.
- SilentTyping adds a keyboard button to the chat bar that turns it on or off. Like the GIF and
  sticker buttons, it's hidden on mobile and in narrow chat bars.
- MessageLogger adds "Remove deleted message" and "Clear edit history" to the message menu, and can
  skip logging for chosen user, channel and server IDs.

### Changed

- AnonymiseFileNames is now AnonymizeFileNames.
- Some settings have clearer names: ForceFlags "Server Features", MessageLinkEmbeds "Maximum
  Previews", RelationshipNotifier "Popup" and SendConfirmation "Confirm Channels".
- MessageLogger makes deleted messages read-only: the hover bar and message menu no longer offer
  replies, reactions, edits, pins or other actions Fluxer's server would reject.
- The Plugins tab and MessageLogger's past edits look more like the rest of Fluxer.
- Plugin descriptions, settings, notifications and other text use clearer wording and US English.
- Lots of behind-the-scenes cleanup, with no change to how Influx works.

### Fixed

- MessageLogger didn't log your own edits when "Don't log your own messages" was turned off. An edit
  that fails to save is no longer kept in the history.
- The Linux installer couldn't find Fluxer when it was installed from the Arch package.
- Running the Linux installer with sudo could stop Fluxer from saving its settings.

## [0.2.5] - 2026-09-23

### Changed

- The Plugins tab uses Fluxer's native settings rows, with a Configure button that opens each
  plugin's settings in a modal.
- MessageLinkEmbeds uses Fluxer's forwarded-message frame for previews and a native card with a
  "Jump to message" button when a linked message is unavailable.
- MessageLogger uses Fluxer's failed-message text styling for deleted messages and native edit
  label styling for past edits.
- KeywordNotify and RelationshipNotifier share Fluxer's native notification handler.

## [0.2.4] - 2026-09-23

### Added

- ForceDeveloperMode plugin: turns on Fluxer's developer mode without tapping the build number 7
  times. An option also shows staff-only settings and menus, though Fluxer's server still refuses
  staff actions.
- ForceFlags plugin: forces flags on or off for chosen users (such as the staff or partner badge),
  and features on or off for chosen servers. Only your client sees the change.

## [0.2.3] - 2026-09-23

### Added

- KeywordNotify plugin: notifies you when a message in a server contains words you choose, and
  highlights matching messages in chat the way mentions are highlighted. Supports whole-word,
  case-sensitive and regular-expression matching. In servers over 250 members, Fluxer only sends new
  messages for the server you have open, so notifications from other large servers can't arrive.
- NoBlockedMessages plugin: hides messages from people you blocked, instead of collapsing them into
  "blocked messages". It can also hide replies to them.
- ShowMeYourName plugin: shows usernames next to display names and nicknames in chat, optionally
  with the discriminator. Follows streamer mode.

## [0.2.2] - 2026-09-23

### Added

- The Influx settings tab shows Fluxer's invite card for the Influx server.

### Changed

- Influx now uses Fluxer's own components instead of custom ones, so it looks and behaves like the
  rest of Fluxer:
  - MessageLinkEmbeds previews linked messages with Fluxer's message preview (avatar, name color,
    attachments and embeds). Click the author's name to jump to the message.
  - The Plugins tab uses Fluxer's empty state and expandable sections for plugin settings.
  - Update and community buttons sit in the settings section header, and links open through Fluxer.
  - MessageLogger shows the time of past edits in Fluxer's tooltip.
- RelationshipNotifier falls back to a toast when Fluxer's banner can't be found.

### Removed

- MessageLinkEmbeds' "Show images" setting. The native preview shows attachments itself.
- RelationshipNotifier's custom fallback banner.

## [0.2.1] - 2026-09-23

### Fixed

- The desktop build looked for its files at the path of the machine that built it, instead of where
  Influx is installed.

## [0.2.0] - 2026-09-23

### Added

- AnonymiseFileNames plugin: renames files you upload so their original names aren't shared.
- MessageLinkEmbeds plugin: previews the message behind Fluxer message links.
- MessageLogger plugin: keeps deleted messages visible and shows the edit history of messages.
- RelationshipNotifier plugin: notifies you when a friend removes you, a friend request is canceled
  or you're removed from a server, including while Fluxer was closed.
- The Plugins tab can search plugins, filter them (the filter is remembered), and change each
  plugin's settings. It marks required plugins and offers a reload when a change needs one.

### Changed

- Influx is built with Bun's bundler instead of esbuild.
- Updated Electron and TypeScript.

## [0.1.0] - 2026-09-22

### Added

- Patch-based plugin system for Fluxer's web and desktop clients.
- Desktop installer for macOS, Windows and Linux, and a browser extension.
- Automatic updates for the desktop version.
- Influx settings category with Plugins and Updates tabs, and the Influx version in Fluxer's build
  info.
- ContributorBadges plugin: shows an Influx Contributor badge on contributors' profiles.
- ForceOwnerCrown plugin: shows the server owner's crown even in servers that hide it.
- SilentTyping plugin: stops Fluxer from telling others that you're typing.

[Unreleased]: https://github.com/imkylecat/influx/compare/v0.9.1...HEAD
[0.9.1]: https://github.com/imkylecat/influx/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/imkylecat/influx/compare/v0.8.4...v0.9.0
[0.8.4]: https://github.com/imkylecat/influx/compare/v0.8.3...v0.8.4
[0.8.3]: https://github.com/imkylecat/influx/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/imkylecat/influx/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/imkylecat/influx/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/imkylecat/influx/compare/v0.7.5...v0.8.0
[0.7.5]: https://github.com/imkylecat/influx/compare/v0.7.4...v0.7.5
[0.7.4]: https://github.com/imkylecat/influx/compare/v0.7.3...v0.7.4
[0.7.3]: https://github.com/imkylecat/influx/compare/v0.7.2...v0.7.3
[0.7.2]: https://github.com/imkylecat/influx/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/imkylecat/influx/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/imkylecat/influx/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/imkylecat/influx/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/imkylecat/influx/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/imkylecat/influx/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/imkylecat/influx/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/imkylecat/influx/compare/v0.2.5...v0.3.0
[0.2.5]: https://github.com/imkylecat/influx/compare/v0.2.4...v0.2.5
[0.2.4]: https://github.com/imkylecat/influx/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/imkylecat/influx/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/imkylecat/influx/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/imkylecat/influx/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/imkylecat/influx/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/imkylecat/influx/releases/tag/v0.1.0

import definePlugin from "@api/Plugins";
import { getPluginData, saveSettings, useSettings } from "@api/Settings";
import { ForkAuthor } from "@utils/constants";
import { Components, goToMessage, Modals, React, showToast, Stores } from "@webpack/common";
import type { FluxerMessage } from "@webpack/fluxer";

interface Bookmark {
  id: string;
  channelId: string;
  guildId?: string | null;
  author: string;
  preview: string;
}

const NAME = "LocalBookmarks";

function bookmarks(account: string): Bookmark[] {
  const saved = (getPluginData(NAME).accounts as Record<string, Bookmark[]> | undefined)?.[account];
  return Array.isArray(saved) ? saved : [];
}

function toggleBookmark(account: string, bookmark: Bookmark): void {
  if (Stores.Users()?.currentUserId !== account) return;
  const data = getPluginData(NAME);
  const saved = bookmarks(account);
  const exists = saved.some((entry) => entry.id === bookmark.id);
  if (!exists && saved.length >= 500) {
    showToast("error", "Remove a bookmark before saving another.");
    return;
  }
  data.accounts = {
    ...(data.accounts as Record<string, Bookmark[]> | undefined),
    [account]: exists ? saved.filter((entry) => entry.id !== bookmark.id) : [bookmark, ...saved],
  };
  saveSettings();
  showToast("success", exists ? "Bookmark removed." : "Message bookmarked.");
}

function BookmarkList() {
  useSettings();
  const account = Stores.Users()?.currentUserId;
  const [query, setQuery] = React.useState("");
  const close = () => Modals()?.pop();
  const search = query.trim().toLowerCase();
  const results = (account ? bookmarks(account) : []).filter((entry) =>
    [entry.author, entry.preview].some((value) => value.toLowerCase().includes(search)),
  );

  return (
    <Components.ModalRoot size="medium" onClose={close}>
      <Components.ModalHeader title="Local bookmarks" onClose={close} />
      <Components.ModalContent>
        <Components.ModalContentLayout>
          <Components.Input
            label="Search bookmarks"
            value={query}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              setQuery(event.currentTarget.value)
            }
          />
          {results.length === 0 && (
            <Components.ModalDescription>
              {search ? "No matching bookmarks." : "Right-click a message to bookmark it."}
            </Components.ModalDescription>
          )}
          {results.map((entry) => (
            <section key={entry.id}>
              <p>
                <strong>{entry.author}</strong> {entry.preview}
              </p>
              <Components.Button
                variant="secondary"
                onClick={() => {
                  const jump = goToMessage();
                  const navigation = Stores.Navigation();
                  if (jump && Stores.Channels()?.getChannel(entry.channelId)) {
                    close();
                    jump(entry.channelId, entry.id);
                  } else if (navigation) {
                    close();
                    if (entry.guildId)
                      navigation.navigateToGuild(entry.guildId, entry.channelId, entry.id, "push");
                    else navigation.navigateToDM(entry.channelId, entry.id, "push");
                  } else {
                    showToast("error", "Could not open the bookmarked message.");
                  }
                }}
              >
                Jump to message
              </Components.Button>
              <Components.Button
                variant="secondary"
                onClick={() => account && toggleBookmark(account, entry)}
              >
                Remove bookmark
              </Components.Button>
            </section>
          ))}
        </Components.ModalContentLayout>
      </Components.ModalContent>
    </Components.ModalRoot>
  );
}

export default definePlugin({
  name: NAME,
  description: "Save and search message bookmarks on this device.",
  authors: [ForkAuthor],
  sourceCredits: [
    {
      label: "Inspired by FavoriteAnything by Davri and nin0dev",
      url: "https://github.com/Equicord/Equicord/tree/main/src/equicordplugins/favoriteAnything",
    },
  ],
  action: {
    label: "Open bookmarks",
    run() {
      const modals = Modals();
      modals?.push(modals.modal(() => <BookmarkList />));
    },
  },
  patches: [
    {
      find: '"ui.action-menu.message-context-menu.render-danger-group.menu-group"',
      replacement: {
        match:
          /messageId:(\i)\.id,"data-flx":"ui\.action-menu\.message-context-menu\.render-danger-group\.remove-reactions-submenu".{0,400}?\]\}\):null,/,
        replace: "$&$self.renderBookmarkItem($1),",
      },
    },
  ],
  renderBookmarkItem(message: FluxerMessage) {
    const account = Stores.Users()?.currentUserId;
    if (!account || !/^\d+$/.test(message.id) || !message.author) return null;
    const saved = bookmarks(account).some((entry) => entry.id === message.id);
    return (
      <Components.MenuGroup>
        <Components.MenuItem
          onClick={() =>
            toggleBookmark(account, {
              id: message.id,
              channelId: message.channelId,
              guildId: message.guildId,
              author: message.author.username,
              preview: message.content.trim().slice(0, 280) || "Attachment or empty message",
            })
          }
        >
          {saved ? "Remove local bookmark" : "Save local bookmark"}
        </Components.MenuItem>
      </Components.MenuGroup>
    );
  },
});

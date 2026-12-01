import definePlugin from "@api/Plugins";
import { ForkAuthor } from "@utils/constants";
import { Components, React, showToast } from "@webpack/common";

export default definePlugin({
  name: "CopyUserMention",
  description: "Adds a user menu action to copy their mention.",
  authors: [ForkAuthor],
  sourceCredits: [
    {
      label: "Inspired by Equicord’s CopyUserMention by Cortex and castdrian",
      url: "https://github.com/Equicord/Equicord/tree/main/src/equicordplugins/copyUserMention",
    },
  ],
  patches: [
    {
      find: '"ui.action-menu.user-context-menu.render-advanced-menu-group.copy-user-id-menu-item"',
      replacement: {
        match:
          /(\(0,\i\.jsx\)\(\i(?:\.\i)?,\{user:(\i),onClose:(\i),"data-flx":"ui\.action-menu\.user-context-menu\.render-advanced-menu-group\.copy-user-id-menu-item"\}\))/,
        replace: "$1,$self.renderMenuItem($2,$3)",
      },
    },
  ],
  renderMenuItem(user: { id: string }, close: () => void) {
    if (!/^\d+$/.test(user.id)) return null;
    return (
      <Components.MenuItem
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(`<@${user.id}>`);
            showToast("success", "Mention copied.");
          } catch {
            showToast("error", "Could not copy the mention.");
          } finally {
            close();
          }
        }}
      >
        Copy mention
      </Components.MenuItem>
    );
  },
});

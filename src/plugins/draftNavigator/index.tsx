import definePlugin from "@api/Plugins";
import { ForkAuthor } from "@utils/constants";
import { Components, Modals, observer, React, Stores } from "@webpack/common";

const DraftNavigator = observer(function DraftNavigator() {
  const [query, setQuery] = React.useState("");
  const search = query.trim().toLowerCase();
  const navigation = Stores.Navigation();
  const drafts = Stores.Drafts()?.getAllDrafts?.() ?? [];
  const close = () => Modals()?.pop();
  const matches = drafts.flatMap(([id, text]) => {
    const channel = Stores.Channels()?.getChannel(id);
    if (!channel || !text.trim()) return [];
    const guild = channel.guildId ? Stores.Guilds()?.getGuild(channel.guildId)?.name : undefined;
    const recipient = channel.recipientIds?.[0];
    const name =
      channel.name ||
      (recipient && Stores.Users()?.getUser(recipient)?.username) ||
      "Direct message";
    const location = guild ? `${guild} / #${name}` : name;
    return [location, text].some((value) => value.toLowerCase().includes(search))
      ? [{ id, channel, text, location }]
      : [];
  });

  return (
    <Components.ModalRoot size="medium" onClose={close}>
      <Components.ModalHeader title="Unsent drafts" onClose={close} />
      <Components.ModalContent>
        <Components.ModalContentLayout>
          <Components.Input
            label="Search drafts"
            value={query}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              setQuery(event.currentTarget.value)
            }
          />
          {matches.length === 0 && (
            <Components.ModalDescription>
              {search ? "No matching drafts." : "No unsent drafts in your channels."}
            </Components.ModalDescription>
          )}
          {matches.map(({ id, channel, text, location }) => (
            <section key={id}>
              <p>
                <strong>{location}</strong>
              </p>
              <p>{text.length > 280 ? `${text.slice(0, 280)}…` : text}</p>
              <Components.Button
                variant="secondary"
                disabled={!navigation}
                onClick={() => {
                  if (!navigation) return;
                  close();
                  if (channel.guildId)
                    navigation.navigateToGuild(channel.guildId, id, undefined, "push");
                  else navigation.navigateToDM(id, undefined, "push");
                }}
              >
                Open draft
              </Components.Button>
            </section>
          ))}
        </Components.ModalContentLayout>
      </Components.ModalContent>
    </Components.ModalRoot>
  );
});

export default definePlugin({
  name: "DraftNavigator",
  description: "Find unsent drafts and jump back to their channels.",
  authors: [ForkAuthor],
  sourceCredits: [
    {
      label: "Inspired by Equicord’s DraftNavigator by rot",
      url: "https://github.com/Equicord/Equicord/tree/main/src/equicordplugins/draftNavigator",
    },
  ],
  action: {
    label: "Find drafts",
    run() {
      const modals = Modals();
      modals?.push(modals.modal(() => <DraftNavigator />));
    },
  },
});

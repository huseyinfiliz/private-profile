import app from "flarum/forum/app";
import { extend, override } from "flarum/common/extend";
import DefaultResolver from "flarum/common/resolvers/DefaultResolver";
import Link from "flarum/common/components/Link";
import Icon from "flarum/common/components/Icon";
import username from "flarum/common/helpers/username";
import listItems from "flarum/common/helpers/listItems";
import ItemList from "flarum/common/utils/ItemList";
import RestrictedProfilePage, {
  restrictedView,
} from "./components/RestrictedProfilePage";
import type User from "flarum/common/models/User";
import type UserCard from "flarum/forum/components/UserCard";
import type UserPage from "flarum/forum/components/UserPage";
import { isProtectedTab } from "./profileTabs";
import type Mithril from "mithril";

function isLockableProfilePath(path: string): boolean {
  const match = path.match(/\/u\/[^/]+(\/[^?#]*)?/);
  if (!match) return false;
  const suffix = match[1]?.replace(/\/$/, "") || "";
  return !/^\/security(?:\/|$)/.test(suffix);
}

export default function () {
  // Gate profile routes before the original page initializes or requests its tab data.
  override(
    DefaultResolver.prototype,
    "onmatch",
    async function (original, args, requestedPath, route) {
      if (
        /\/u\/:username(?:\/|$)/.test(route) &&
        typeof args.username === "string"
      ) {
        const lockdownPossible =
          app.forum.attribute<string>("profileLockdownMode") !== "tabs" &&
          isLockableProfilePath(requestedPath);
        if (isProtectedTab(requestedPath) || lockdownPossible) {
          const user = await app.store.find<User>("users", args.username, {
            bySlug: true,
          });
          if (
            user.attribute<boolean>("canViewProfile") === false &&
            (user.attribute<boolean>("isProfileLocked") === true ||
              isProtectedTab(requestedPath))
          ) {
            return RestrictedProfilePage;
          }
        }
      }
      return original(args, requestedPath, route);
    },
  );

  // Also cover UserPage subclasses routed through custom resolvers.
  override<UserPage, "view">(
    "flarum/forum/components/UserPage",
    "view",
    function (original) {
      const path = m.route.get();
      return this.user?.attribute<boolean>("canViewProfile") === false &&
        ((this.user.attribute<boolean>("isProfileLocked") === true &&
          isLockableProfilePath(path)) ||
          isProtectedTab(path))
        ? restrictedView(this)
        : original();
    },
  );

  app.beforeMount(() => {
    extend<UserPage, "navItems">(
      "flarum/forum/components/UserPage",
      "navItems",
      function (items) {
        if (this.user?.attribute<boolean>("canViewProfile") !== false) return;
        for (const item of items.toArray()) {
          const vnode = item as Mithril.Vnode<{
            href?: string;
            className?: string;
          }>;
          if (vnode?.attrs?.href && isProtectedTab(vnode.attrs.href)) {
            vnode.attrs.className = `${vnode.attrs.className || ""} PrivateProfile-restrictedTab`;
          }
        }
      },
    );

    override<UserCard, "contentItems">(
      "flarum/forum/components/UserCard",
      "contentItems",
      function (original) {
        const user = this.attrs.user;
        if (!user || user.attribute<boolean>("hideUserCardInfo") !== true) {
          return original();
        }

        const items = new ItemList<Mithril.Children>();
        const badges = user.badges().toArray();
        const membersOnly =
          user.attribute<string>("effectiveProfileVisibility") === "members";

        items.add(
          "identity",
          <h1 className="UserCard-identity">
            {this.attrs.editable ? (
              username(user)
            ) : (
              <Link href={app.route.user(user)}>{username(user)}</Link>
            )}
          </h1>,
          100,
        );

        if (badges.length) {
          items.add(
            "badges",
            <ul className="UserCard-badges badges">{listItems(badges)}</ul>,
            90,
          );
        }

        items.add(
          "info",
          <ul className="UserCard-info">
            <li className="PrivateProfile-cardNotice">
              <Icon name="fas fa-lock" />{" "}
              {app.translator.trans(
                `huseyinfiliz-private-profile.forum.${membersOnly ? "card_members_only" : "card_is_private"}`,
              )}
            </li>
          </ul>,
          80,
        );

        return items;
      },
    );
  });
}

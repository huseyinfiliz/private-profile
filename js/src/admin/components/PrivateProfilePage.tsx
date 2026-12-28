import app from "flarum/admin/app";
import ExtensionPage, {
  type ExtensionPageAttrs,
} from "flarum/admin/components/ExtensionPage";
import Form from "flarum/common/components/Form";
import FormGroup from "flarum/common/components/FormGroup";
import Icon from "flarum/common/components/Icon";
import Tabs, { type TabItem } from "flarum/common/components/Tabs";
import extractText from "flarum/common/utils/extractText";
import type ItemList from "flarum/common/utils/ItemList";
import type Stream from "flarum/common/utils/Stream";
import type Mithril from "mithril";
import TabDiscovery from "./TabDiscovery";
import type { ProfileTab } from "../../forum/profileTabs";

const VISIBILITY_SETTING = "huseyinfiliz-private-profile.default_visibility";
const MODE_SETTING = "huseyinfiliz-private-profile.visibility_mode";
const AUDIENCE_SETTING = "huseyinfiliz-private-profile.private_visibility";
const HIDE_USER_CARD_SETTING = "huseyinfiliz-private-profile.hide_user_card";
const LOCKDOWN_SETTING = "huseyinfiliz-private-profile.lockdown_mode";

export default class PrivateProfilePage extends ExtensionPage {
  private defaultValues: Record<string, string> = {};

  private label(tab: ProfileTab) {
    return tab.id.startsWith("auto_")
      ? tab.label || tab.path
      : app.translator.trans(
          `huseyinfiliz-private-profile.admin.tabs.${tab.id}`,
        );
  }

  private ensureSettings(tabs: ProfileTab[], selected: string[]) {
    // All tabs share ExtensionPage's settings streams and save/reset controls.
    for (const tab of tabs) {
      const key = `huseyinfiliz-private-profile.hide_${tab.id}`;
      const fallback = selected.includes(tab.id) ? "1" : "0";
      this.defaultValues[key] = fallback;
      this.setting(key, fallback, this.label(tab));
    }

    const visibilityFallback =
      app.forum.attribute<string>("profileVisibilityDefault") || "everyone";
    const modeFallback =
      app.forum.attribute<string>("profileVisibilityMode") || "member";
    const audienceFallback =
      app.forum.attribute<string>("profilePrivacyAudience") || "private";
    const hideUserCardFallback = app.forum.attribute<boolean>(
      "hidePrivateUserCard",
    )
      ? "1"
      : "0";
    const lockdownFallback =
      app.forum.attribute<string>("profileLockdownMode") || "tabs";

    this.defaultValues[VISIBILITY_SETTING] = visibilityFallback;
    this.setting(
      VISIBILITY_SETTING,
      visibilityFallback,
      app.translator.trans(
        "huseyinfiliz-private-profile.admin.settings.forced_visibility_label",
      ),
    );

    this.defaultValues[MODE_SETTING] = modeFallback;
    this.setting(
      MODE_SETTING,
      modeFallback,
      app.translator.trans(
        "huseyinfiliz-private-profile.admin.settings.mode_label",
      ),
    );

    this.defaultValues[AUDIENCE_SETTING] = audienceFallback;
    this.setting(
      AUDIENCE_SETTING,
      audienceFallback,
      app.translator.trans(
        "huseyinfiliz-private-profile.admin.settings.private_audience_label",
      ),
    );

    this.defaultValues[HIDE_USER_CARD_SETTING] = hideUserCardFallback;
    this.setting(
      HIDE_USER_CARD_SETTING,
      hideUserCardFallback,
      app.translator.trans(
        "huseyinfiliz-private-profile.admin.settings.hide_user_card_label",
      ),
    );

    this.defaultValues[LOCKDOWN_SETTING] = lockdownFallback;
    this.setting(
      LOCKDOWN_SETTING,
      lockdownFallback,
      app.translator.trans(
        "huseyinfiliz-private-profile.admin.settings.lockdown_mode_label",
      ),
    );
  }

  dirty(): Record<string, string> {
    const dirty: Record<string, string> = {};

    Object.keys(this.settings).forEach((key) => {
      const value = this.settings[key]();
      const baseline = app.data.settings[key] ?? this.defaultValues[key] ?? "";

      if (key.startsWith("huseyinfiliz-private-profile.hide_")) {
        const currentBool = Boolean(value && value !== "0");
        const baselineBool = Boolean(baseline && baseline !== "0");
        if (currentBool !== baselineBool) {
          dirty[key] = currentBool ? "1" : "0";
        }
      } else if (value !== baseline) {
        dirty[key] = value;
      }
    });

    return dirty;
  }

  unsavedTabs(): Set<string> {
    const result = super.unsavedTabs();
    const dirtyKeys = Object.keys(this.dirty());
    if (!dirtyKeys.length) return result;

    const tabs = app.forum.attribute<ProfileTab[]>("profilePrivacyTabs") || [];
    const tabMap = new Map<string, string>();
    for (const tab of tabs) {
      tabMap.set(
        `huseyinfiliz-private-profile.hide_${tab.id}`,
        tab.apiProtected ? "supported" : "pageOnly",
      );
    }
    tabMap.set(VISIBILITY_SETTING, "settings");
    tabMap.set(MODE_SETTING, "settings");
    tabMap.set(AUDIENCE_SETTING, "settings");
    tabMap.set(HIDE_USER_CARD_SETTING, "settings");
    tabMap.set(LOCKDOWN_SETTING, "settings");

    for (const key of dirtyKeys) {
      const targetTab = tabMap.get(key);
      if (targetTab) {
        result.add(targetTab);
      }
    }

    return result;
  }

  pageTabItems(): ItemList<TabItem> {
    const tabs = app.forum.attribute<ProfileTab[]>("profilePrivacyTabs") || [];
    const selected = app.forum.attribute<string[]>("profileHiddenTabs") || [];
    this.ensureSettings(tabs, selected);

    const items = super.pageTabItems();
    const unsaved = this.unsavedTabs();
    const unsavedLabel = extractText(
      app.translator.trans("core.admin.extension.unsaved_changes"),
    );

    const supportedCount = tabs.filter((entry) => !!entry.apiProtected).length;
    const pageOnlyCount = tabs.length - supportedCount;

    items.add(
      "supported",
      {
        id: "supported",
        label: app.translator.trans(
          "huseyinfiliz-private-profile.admin.settings.supported_group",
        ),
        icon: "fas fa-shield-alt",
        badge: supportedCount,
        indicator: unsaved.has("supported"),
        indicatorLabel: unsaved.has("supported") ? unsavedLabel : undefined,
      },
      30,
    );

    items.add(
      "pageOnly",
      {
        id: "pageOnly",
        label: app.translator.trans(
          "huseyinfiliz-private-profile.admin.settings.page_only_group",
        ),
        icon: "far fa-eye",
        badge: pageOnlyCount,
        indicator: unsaved.has("pageOnly"),
        indicatorLabel: unsaved.has("pageOnly") ? unsavedLabel : undefined,
      },
      20,
    );

    items.add(
      "settings",
      {
        id: "settings",
        label: app.translator.trans(
          "huseyinfiliz-private-profile.admin.settings.settings_group",
        ),
        icon: "fas fa-cog",
        indicator: unsaved.has("settings"),
        indicatorLabel: unsaved.has("settings") ? unsavedLabel : undefined,
      },
      10,
    );

    return items;
  }

  pageTabs(
    vnode: Mithril.VnodeDOM<ExtensionPageAttrs, this>,
    tabs: TabItem[],
  ): Mithril.Children {
    if (tabs.length <= 1) {
      return super.pageTabs(vnode, tabs);
    }

    const active = tabs.find((tab) => tab.id === this.activePageTab)
      ? this.activePageTab!
      : tabs[0].id;
    this.shownTab = active;

    return (
      <div className="ExtensionPage-tabs">
        <div className="container">
          <div className="PrivateProfile-tabsWrap">
            <Tabs
              tabs={tabs}
              active={active}
              idPrefix={`${this.extension.id}-settings`}
              onchange={this.changePageTab.bind(this)}
            >
              {this.pageTabContent(active, vnode)}
            </Tabs>
            <div className="PrivateProfile-actions">
              <TabDiscovery
                ondiscover={(discovered: ProfileTab[]) =>
                  app.forum.pushAttributes({ profilePrivacyTabs: discovered })
                }
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  pageTabContent(
    tab: string,
    vnode: Mithril.VnodeDOM<ExtensionPageAttrs, this>,
  ): Mithril.Children {
    if (tab !== "supported" && tab !== "pageOnly" && tab !== "settings") {
      return super.pageTabContent(tab, vnode);
    }

    const tabs = app.forum.attribute<ProfileTab[]>("profilePrivacyTabs") || [];
    const selected = app.forum.attribute<string[]>("profileHiddenTabs") || [];
    this.ensureSettings(tabs, selected);

    return (
      <div className="PrivateProfilePage">
        <Form className="PrivateProfile-form">
          <div className="PrivateProfile-settingsContent">
            {tab === "settings"
              ? this.visibilitySettings()
              : this.profileTabs(tab, tabs, selected)}
          </div>
          <div className="PrivateProfile-saveControls">
            {this.submitButton()}
            {this.resetButton(undefined, undefined, this.extension.id)}
          </div>
        </Form>
      </div>
    );
  }

  private visibilitySettings() {
    const memberMode = this.setting(MODE_SETTING)() !== "admin";
    return (
      <div className="PrivateProfile-generalSettings">
        <h3>
          {app.translator.trans(
            "huseyinfiliz-private-profile.admin.settings.settings_group",
          )}
        </h3>
        {this.buildSettingComponent({
          setting: MODE_SETTING,
          containerClassName: "PrivateProfile-modeSetting",
          type: "select",
          label: app.translator.trans(
            "huseyinfiliz-private-profile.admin.settings.mode_label",
          ),
          options: {
            member: app.translator.trans(
              "huseyinfiliz-private-profile.admin.settings.mode_member",
            ),
            admin: app.translator.trans(
              "huseyinfiliz-private-profile.admin.settings.mode_admin",
            ),
          },
          default: "member",
        })}
        <div
          className="PrivateProfile-supportInfo PrivateProfile-visibilityInfo"
          role="note"
        >
          <Icon name="fas fa-info-circle" />
          <div>
            <p>
              {app.translator.trans(
                "huseyinfiliz-private-profile.admin.settings.visibility_scope",
              )}
            </p>
            <p>
              {app.translator.trans(
                `huseyinfiliz-private-profile.admin.settings.${memberMode ? "member_mode_help" : "admin_mode_help"}`,
              )}
            </p>
            {memberMode ? (
              <p>
                {app.translator.trans(
                  "huseyinfiliz-private-profile.admin.settings.member_scope_help",
                )}
              </p>
            ) : (
              (["everyone", "members", "private"] as const).map((level) => (
                <p>
                  <strong>
                    {app.translator.trans(
                      `huseyinfiliz-private-profile.admin.settings.option_${level}`,
                    )}
                    :{" "}
                  </strong>
                  {app.translator.trans(
                    `huseyinfiliz-private-profile.admin.settings.visibility_${level}`,
                  )}
                </p>
              ))
            )}
            <p>
              {app.translator.trans(
                "huseyinfiliz-private-profile.admin.settings.preferences_preserved",
              )}
            </p>
          </div>
        </div>
        {memberMode
          ? this.buildSettingComponent({
              setting: AUDIENCE_SETTING,
              containerClassName: "PrivateProfile-audienceSetting",
              type: "select",
              label: app.translator.trans(
                "huseyinfiliz-private-profile.admin.settings.private_audience_label",
              ),
              help: app.translator.trans(
                "huseyinfiliz-private-profile.admin.settings.private_audience_help",
              ),
              options: {
                members: app.translator.trans(
                  "huseyinfiliz-private-profile.admin.settings.audience_members",
                ),
                private: app.translator.trans(
                  "huseyinfiliz-private-profile.admin.settings.audience_private",
                ),
              },
              default: "private",
            })
          : this.buildSettingComponent({
              setting: VISIBILITY_SETTING,
              containerClassName: "PrivateProfile-forcedSetting",
              type: "select",
              label: app.translator.trans(
                "huseyinfiliz-private-profile.admin.settings.forced_visibility_label",
              ),
              help: app.translator.trans(
                "huseyinfiliz-private-profile.admin.settings.forced_visibility_help",
              ),
              options: {
                everyone: app.translator.trans(
                  "huseyinfiliz-private-profile.admin.settings.option_everyone",
                ),
                members: app.translator.trans(
                  "huseyinfiliz-private-profile.admin.settings.option_members",
                ),
                private: app.translator.trans(
                  "huseyinfiliz-private-profile.admin.settings.option_private",
                ),
              },
              default:
                app.forum.attribute<string>("profileVisibilityDefault") ||
                "everyone",
            })}
        {this.lockdownSettings(memberMode)}
        {this.buildSettingComponent({
          setting: HIDE_USER_CARD_SETTING,
          containerClassName: "PrivateProfile-hideUserCardSetting",
          type: "bool",
          label: app.translator.trans(
            "huseyinfiliz-private-profile.admin.settings.hide_user_card_label",
          ),
          help: app.translator.trans(
            "huseyinfiliz-private-profile.admin.settings.hide_user_card_help",
          ),
        })}
      </div>
    );
  }

  private lockdownSettings(memberMode: boolean) {
    const lockdownStream = this.setting(LOCKDOWN_SETTING, "tabs");
    const storedLockdown = lockdownStream();
    const effectiveLockdown =
      !memberMode && storedLockdown === "member" ? "tabs" : storedLockdown;
    const lockdownOptions: Record<string, Mithril.Children> = {
      tabs: app.translator.trans(
        "huseyinfiliz-private-profile.admin.settings.lockdown_tabs",
      ),
      full: app.translator.trans(
        "huseyinfiliz-private-profile.admin.settings.lockdown_full",
      ),
    };
    if (memberMode) {
      lockdownOptions.member = app.translator.trans(
        "huseyinfiliz-private-profile.admin.settings.lockdown_member",
      );
    }

    const adaptedStream = ((...args: [string?]) => {
      if (args.length) return lockdownStream(args[0] as string);
      return effectiveLockdown;
    }) as Stream<string>;

    return (
      <>
        <FormGroup
          containerClassName="PrivateProfile-lockdownSetting"
          type="select"
          label={app.translator.trans(
            "huseyinfiliz-private-profile.admin.settings.lockdown_mode_label",
          )}
          help={app.translator.trans(
            `huseyinfiliz-private-profile.admin.settings.lockdown_help_${effectiveLockdown}`,
          )}
          options={lockdownOptions}
          default="tabs"
          stream={adaptedStream}
        />
        {!memberMode && storedLockdown === "member" && (
          <p className="helpText PrivateProfile-lockdownNote">
            {app.translator.trans(
              "huseyinfiliz-private-profile.admin.settings.lockdown_admin_fallback_note",
            )}
          </p>
        )}
      </>
    );
  }

  private profileTabs(
    activeTab: "supported" | "pageOnly",
    tabs: ProfileTab[],
    selected: string[],
  ) {
    const visible = tabs.filter(
      (tab) => !!tab.apiProtected === (activeTab === "supported"),
    );
    return (
      <div className="PrivateProfile-tabSettings">
        <h3>
          {app.translator.trans(
            "huseyinfiliz-private-profile.admin.settings.hidden_tabs_label",
          )}
        </h3>
        <p className="helpText PrivateProfile-introduction">
          {app.translator.trans(
            "huseyinfiliz-private-profile.admin.settings.hidden_tabs_help",
          )}
        </p>
        <div
          className={`PrivateProfile-supportInfo PrivateProfile-supportInfo--${activeTab}`}
          role="note"
        >
          <Icon
            name={
              activeTab === "supported"
                ? "fas fa-shield-alt"
                : "fas fa-info-circle"
            }
          />
          <div>
            <p>
              {app.translator.trans(
                `huseyinfiliz-private-profile.admin.settings.${activeTab === "supported" ? "api_supported_help" : "api_unsupported_help"}`,
              )}
            </p>
            {activeTab === "pageOnly" && (
              <p className="PrivateProfile-apiRequest">
                {app.translator.trans(
                  "huseyinfiliz-private-profile.admin.settings.api_request",
                  {
                    a: m("a", {
                      href: "https://discuss.flarum.org/d/36967-private-profile-extension",
                      target: "_blank",
                      rel: "noopener noreferrer",
                    }),
                  },
                )}
              </p>
            )}
          </div>
        </div>
        <div className="PrivateProfile-tabList">
          {visible.map((tab) => (
            <div
              key={tab.id}
              className="PrivateProfile-tabOption"
              data-tab-id={tab.id}
              data-api-protected={String(!!tab.apiProtected)}
            >
              {this.buildSettingComponent({
                setting: `huseyinfiliz-private-profile.hide_${tab.id}`,
                type: "bool",
                label: this.label(tab),
                default: selected.includes(tab.id),
              })}
            </div>
          ))}
        </div>
        {!visible.length && (
          <div className="PrivateProfile-emptyState">
            <Icon name="far fa-folder-open" />
            <p>
              {app.translator.trans(
                "huseyinfiliz-private-profile.admin.settings.no_tabs",
              )}
            </p>
          </div>
        )}
      </div>
    );
  }
}

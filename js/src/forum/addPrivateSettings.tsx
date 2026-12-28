import app from "flarum/forum/app";
import { extend } from "flarum/common/extend";
import Switch from "flarum/common/components/Switch";
import type SettingsPage from "flarum/forum/components/SettingsPage";

type PrivateSettingsPage = SettingsPage & {
  privateProfileLoading?: boolean;
  privateProfileLockdownLoading?: boolean;
};

export default function () {
  extend<PrivateSettingsPage, "settingsItems">(
    "flarum/forum/components/SettingsPage",
    "settingsItems",
    function (items) {
      const user = this.user;
      if (
        !user ||
        app.forum.attribute<string>("profileVisibilityMode") === "admin"
      )
        return;

      const audience =
        app.forum.attribute<string>("profilePrivacyAudience") === "members"
          ? "members"
          : "private";
      const lockdownMode =
        app.forum.attribute<string>("profileLockdownMode") || "tabs";
      const enabled = !!user.attribute<boolean>("privateProfileEnabled");
      items.add(
        "profileVisibility",
        <div className="Form-group PrivateProfile-setting">
          <label>
            {app.translator.trans(
              "huseyinfiliz-private-profile.forum.user.settings.private_profile_heading",
            )}
          </label>
          <Switch
            state={enabled}
            disabled={this.privateProfileLoading}
            loading={this.privateProfileLoading}
            onchange={(value: boolean) => {
              this.privateProfileLoading = true;
              user
                .savePreferences({ privateProfileEnabled: value })
                .catch(() => {})
                .finally(() => {
                  this.privateProfileLoading = false;
                  m.redraw();
                });
            }}
          >
            {app.translator.trans(
              "huseyinfiliz-private-profile.forum.user.settings.private_profile_description",
            )}
          </Switch>
          <div className="helpText">
            {app.translator.trans(
              `huseyinfiliz-private-profile.forum.user.settings.${lockdownMode === "full" ? `private_profile_help_full_${audience}` : `private_profile_help_${audience}`}`,
            )}
          </div>
          {lockdownMode !== "full" && (
            <div className="helpText">
              {app.translator.trans(
                "huseyinfiliz-private-profile.forum.user.settings.private_profile_help_public",
              )}
            </div>
          )}
          {lockdownMode === "member" && enabled && (
            <div className="PrivateProfile-lockdownOption">
              <Switch
                state={!!user.attribute<boolean>("privateProfileFullLockdown")}
                disabled={this.privateProfileLockdownLoading}
                loading={this.privateProfileLockdownLoading}
                onchange={(value: boolean) => {
                  this.privateProfileLockdownLoading = true;
                  user
                    .savePreferences({ privateProfileFullLockdown: value })
                    .catch(() => {})
                    .finally(() => {
                      this.privateProfileLockdownLoading = false;
                      m.redraw();
                    });
                }}
              >
                {app.translator.trans(
                  "huseyinfiliz-private-profile.forum.user.settings.full_lockdown_description",
                )}
              </Switch>
              <div className="helpText">
                {app.translator.trans(
                  "huseyinfiliz-private-profile.forum.user.settings.full_lockdown_help",
                )}
              </div>
            </div>
          )}
        </div>,
      );
    },
  );
}

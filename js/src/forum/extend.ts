import type IExtender from "flarum/common/extenders/IExtender";
import addPrivateProfileSettings from "./addPrivateSettings";
import addPrivateProfileHandler from "./addPrivateProfileHandler";
import discoverProfileTabs from "./discoverProfileTabs";

export default [
  { extend: addPrivateProfileSettings },
  { extend: addPrivateProfileHandler },
  { extend: discoverProfileTabs },
] satisfies IExtender[];

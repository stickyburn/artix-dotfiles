import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const themeDir = dirname(fileURLToPath(import.meta.url));
const configDir = dirname(themeDir);
const source = JSON.parse(readFileSync(join(themeDir, "hyprway.json"), "utf8"));
const { colors, roles, light_roles: lightRoles } = source;
const checkOnly = process.argv.includes("--check");
let stale = false;

for (const [name, value] of Object.entries(colors)) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) {
    throw new Error(`Invalid color ${name}: ${value}`);
  }
}

const roleNames = Object.keys(roles).sort();
for (const [scheme, schemeRoles] of Object.entries({ dark: roles, light: lightRoles })) {
  if (!schemeRoles || Object.keys(schemeRoles).sort().join() !== roleNames.join()) {
    throw new Error(`${scheme} roles must match the canonical role set`);
  }
  for (const [role, token] of Object.entries(schemeRoles)) {
    if (!colors[token]) {
      throw new Error(`Unknown ${scheme} token ${token} for role ${role}`);
    }
  }
}

function color(name) {
  if (!colors[name]) throw new Error(`Unknown token ${name}`);
  return colors[name];
}
const role = (name) => color(roles[name]);
const lightRole = (name) => color(lightRoles[name]);

function write(relativePath, content) {
  const path = join(configDir, relativePath);
  const next = `${content.trim()}\n`;
  let current = "";

  try {
    current = readFileSync(path, "utf8");
  } catch {}

  if (current !== next) {
    if (checkOnly) {
      stale = true;
      console.error(`stale ${relativePath}`);
      return;
    }
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, next);
    console.log(`updated ${relativePath}`);
  }
}

function renderCss(schemeRoles) {
  const roleLines = Object.entries(schemeRoles).map(([name, token]) => `@define-color ${name} ${color(token)};`);
  return ["/* Generated from hyprway. */", ...roleLines].join("\n");
}

function renderRofi(schemeRoles) {
  // Rasi property names allow hyphens, but not underscores.
  const roleLines = Object.entries(schemeRoles).map(([name, token]) => `    ${name.replaceAll("_", "-")}: ${color(token)};`);
  return `/* Generated from hyprway. */
* {
${roleLines.join("\n")}

    surface: ${color("surface")}E6;
    font: "Optimistic Text 10";
    background-color: transparent;
    text-color: @foreground-muted;
}

window {
    width: 28%;
    border: 0px;
    border-radius: 0px;
    background-color: @surface;
    padding: 10px;
}

inputbar {
    children: [ "prompt", "entry" ];
    spacing: 12px;
    background-color: transparent;
    border: 2px solid;
    border-color: @focus;
    border-radius: 7px;
    margin: 2px 2px 12px;
    padding: 11px 14px;
}

prompt {
    text-color: @foreground;
}

entry {
    text-color: @foreground;
    font: "Optimistic Text 12";
}

listview {
    lines: 7;
    fixed-height: true;
    cycle: false;
    scrollbar: false;
    border: 0px solid;
    spacing: 4px;
}

element {
    border: 0px solid;
    border-radius: 5px;
    margin: 0px 2px;
    padding: 8px 10px;
}

element selected.normal {
    background-color: @focus;
    text-color: @on-accent;
}

element-text {
    vertical-align: 0.5;
    background-color: inherit;
    text-color: inherit;
}

element-icon {
    vertical-align: 0.5;
    background-color: inherit;
    size: 1.8em;
    margin: 0px 11px 0px 0px;
}

message {
    background-color: transparent;
    border: 0px;
}`;
}

function renderLua() {
  const primitiveLines = Object.entries(colors).map(([name, value]) => `  ${name} = \"${value}\",`);
  const roleLines = Object.entries(roles).map(([name, token]) => `    ${name} = color.${token},`);
  const lightRoleLines = Object.entries(lightRoles).map(([name, token]) => `    ${name} = color.${token},`);
  return [
    "-- Generated from hyprway.",
    "local color = {",
    ...primitiveLines,
    "}",
    "",
    "local theme = {",
    "  color = color,",
    "  role = {",
    ...roleLines,
    "  },",
    "  light_role = {",
    ...lightRoleLines,
    "  },",
    "}",
    "",
    "for name, value in pairs(color) do",
    "  theme[name] = value",
    "end",
    "",
    "return theme",
  ].join("\n");
}

function renderKittyLight() {
  return `# Generated from hyprway.
background ${lightRole("background")}
foreground ${lightRole("foreground")}
cursor ${lightRole("danger")}
macos_titlebar_color background

color0 ${color("background")}
color1 ${color("signal_light")}
color2 ${color("mint_light")}
color3 ${lightRole("accent")}
color4 ${color("violet_light")}
color5 ${lightRole("accent")}
color6 ${color("mint_light")}
color7 ${color("edge")}
color8 ${color("edge")}
color9 ${color("signal_light")}
color10 ${color("mint_light")}
color11 ${lightRole("accent")}
color12 ${color("violet_light")}
color13 ${lightRole("accent")}
color14 ${color("mint_light")}
color15 ${color("background")}

active_tab_foreground ${lightRole("on_accent")}
active_tab_background ${lightRole("focus")}
inactive_tab_foreground ${lightRole("foreground")}
inactive_tab_background ${lightRole("background")}`;
}

function renderKittyDark() {
  return `# Generated from hyprway.
background ${role("background")}
foreground ${role("foreground")}
cursor ${role("foreground")}
macos_titlebar_color background

color0 ${color("background")}
color1 ${color("signal")}
color2 ${color("mint")}
color3 ${color("pink")}
color4 ${color("violet")}
color5 ${color("pink")}
color6 ${color("mint")}
color7 ${color("text")}
color8 ${color("muted")}
color9 ${color("signal")}
color10 ${color("mint")}
color11 ${color("mint_tint")}
color12 ${color("violet")}
color13 ${color("pink")}
color14 ${color("mint")}
color15 ${color("mint_tint")}

active_tab_foreground ${role("on_accent")}
active_tab_background ${role("focus")}
inactive_tab_foreground ${role("foreground")}
inactive_tab_background ${role("background")}`;
}

function renderSwaync() {
  const rgb = role("panel_bg").slice(1).match(/../g).map((hex) => parseInt(hex, 16)).join(", ");
  return `${renderCss(roles)}

:root {
  --noti-bg: ${rgb};
}`;
}

function renderZsh() {
  return `# Generated from hyprway.
typeset -g HYPRWAY_BORDER='${role("border")}'
typeset -g HYPRWAY_ACCENT='magenta'
typeset -g HYPRWAY_FOCUS='blue'`;
}

function renderLazygit() {
  return `# Generated from hyprway.
gui:
  theme:
    activeBorderColor: ["${role("focus")}", bold]
    inactiveBorderColor: ["${role("foreground")}"]
    searchingActiveBorderColor: ["${role("accent")}", bold]
    optionsTextColor: ["${role("focus")}"]
    selectedLineBgColor: ["${role("selection_bg")}"]
    selectedRangeBgColor: ["${role("border")}"]
    cherryPickedCommitFgColor: ["${role("background")}"]
    cherryPickedCommitBgColor: ["${role("accent")}"]
    markedBaseCommitFgColor: ["${role("background")}"]
    markedBaseCommitBgColor: ["${role("success")}"]
    unstagedChangesColor: ["${role("danger")}"]
    defaultFgColor: ["${role("foreground")}"]`;
}

function renderBtop() {
  const values = {
    main_bg: "background",
    main_fg: "text",
    title: "violet",
    hi_fg: "violet",
    selected_bg: "violet",
    selected_fg: "edge",
    inactive_fg: "edge",
    proc_misc: "mint",
    cpu_box: "violet",
    mem_box: "violet",
    net_box: "violet",
    proc_box: "violet",
    div_line: "edge",
    temp_start: "violet",
    temp_mid: "pink",
    temp_end: "mint",
    cpu_start: "violet",
    cpu_mid: "pink",
    cpu_end: "mint",
    free_start: "mint",
    free_mid: "mint",
    free_end: "mint",
    cached_start: "mint",
    cached_mid: "mint",
    cached_end: "mint",
    available_start: "mint",
    available_mid: "mint",
    available_end: "mint",
    used_start: "violet",
    used_mid: "pink",
    used_end: "signal",
    download_start: "mint",
    download_mid: "mint",
    download_end: "mint",
    upload_start: "violet",
    upload_mid: "pink",
    upload_end: "signal",
  };

  return [
    "# Generated from hyprway.",
    ...Object.entries(values).map(([name, token]) => `theme[${name}]=\"${color(token)}\"`),
  ].join("\n");
}

function renderYazi() {
  return `# Generated from hyprway.
[flavor]
dark = "hyprway-dark"
light = "hyprway-light"`;
}

function renderYaziFlavor(schemeRoles) {
  const schemeRole = (name) => color(schemeRoles[name]);
  return `# Generated from hyprway.
[indicator]
preview = {}
current = { fg = "${schemeRole("on_accent")}", bg = "${schemeRole("focus")}" }
parent = { fg = "${schemeRole("on_accent")}", bg = "${schemeRole("focus")}" }

[mgr]
cwd = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }

[mode]
normal_main = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
normal_alt = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
select_main = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
select_alt = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
unset_main = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
unset_alt = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }

[status]
overall = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
perm_type = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
perm_read = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
perm_write = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
perm_exec = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
perm_sep = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
progress_label = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
progress_normal = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }
progress_error = { fg = "${schemeRole("background")}", bg = "${schemeRole("background")}" }

[pick]
border = { fg = "${schemeRole("focus")}" }

[pick.active]
fg = "${schemeRole("on_accent")}"
bg = "${schemeRole("focus")}"

[pick.inactive]
fg = "${schemeRole("foreground")}"

[input]
border = { fg = "${schemeRole("focus")}" }
title = { fg = "${schemeRole("foreground")}" }
value = { fg = "${schemeRole("foreground")}" }
selected = { reversed = true }

[confirm]
border = { fg = "${schemeRole("focus")}" }
title = { fg = "${schemeRole("foreground")}" }
body = { fg = "${schemeRole("foreground")}" }
list = { fg = "${schemeRole("foreground")}" }
btn_yes = { reversed = true }
btn_no = { fg = "${schemeRole("foreground")}" }`;
}

function renderYaziTmTheme(schemeRoles, name) {
  const schemeRole = (roleName) => color(schemeRoles[roleName]);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>name</key>
  <string>${name}</string>
  <key>settings</key>
  <array>
    <dict>
      <key>settings</key>
      <dict>
        <key>background</key>
        <string>${schemeRole("background")}</string>
        <key>foreground</key>
        <string>${schemeRole("foreground")}</string>
      </dict>
    </dict>
  </array>
</dict>
</plist>`;
}

function renderOpenCode() {
  const mix = (from, to, amount) => `#${[1, 3, 5].map((offset) => {
    const start = parseInt(from.slice(offset, offset + 2), 16);
    const end = parseInt(to.slice(offset, offset + 2), 16);
    return Math.round(start + (end - start) * amount).toString(16).padStart(2, "0");
  }).join("")}`;
  const steps = [100, 200, 300, 400, 500, 600, 700, 800, 900];

  function mode(schemeRoles, light) {
    const r = (name) => color(schemeRoles[name]);
    const c = (dark, bright) => color(light ? bright : dark);
    // Step 200 retains the original accent; higher steps approach the background.
    const scale = (accent) => Object.fromEntries(steps.map((step) => [step,
      step === 100 ? mix(accent, r("foreground"), 0.25)
        : mix(accent, r("background"), (step - 200) / 700),
    ]));
    const added = c("mint", "mint_light");
    const removed = c("signal", "signal_light");
    const violet = c("violet", "violet_light");
    const text = c("text", "text_light");
    const muted = c("muted", "edge");
    const diffBg = { added: c("surface", "mint_tint"), removed: c("edge", "lavender_light") };
    return {
      hue: {
        gray: Object.fromEntries(steps.map((step, index) => [step, [
          r("foreground"), r("foreground"),
          mix(r("foreground"), r("foreground_muted"), 0.5), r("foreground_muted"),
          mix(r("foreground_muted"), r("elevated_bg"), 0.5), r("elevated_bg"),
          r("panel_bg"), r("background"), r("background"),
        ][index]])),
        red: scale(removed), orange: "$hue.accent", yellow: "$hue.accent",
        green: scale(added), cyan: "$hue.green", blue: "$hue.purple",
        purple: scale(violet), accent: scale(r("accent")),
        interactive: scale(r("focus")), neutral: "$hue.gray",
      },
      categorical: ["accent", "purple", "green", "red"],
      text: {
        base: "$hue.neutral.200", muted: "$hue.neutral.400",
        action: {
          primary: {
            base: "$text.base", $disabled: "$text.muted",
            $focused: r("background"), $selected: "$hue.interactive.200",
          },
          secondary: { base: "$text.muted", $hovered: "$text.base" },
          destructive: { base: r("background"), $disabled: "$text.muted" },
        },
        formfield: {
          base: "$text.base", $hovered: "$hue.interactive.200",
          $focused: "$hue.interactive.200", $pressed: "$hue.interactive.200",
          $disabled: "$text.muted", $selected: "$hue.interactive.200",
        },
        feedback: {
          error: { base: r("danger") }, warning: { base: r("accent") },
          success: { base: r("success") }, info: { base: r("success") },
        },
      },
      background: {
        base: "$hue.neutral.800",
        raised: { base: "$hue.neutral.700", high: "$hue.neutral.600", max: "$hue.neutral.500" },
        action: {
          primary: {
            base: "transparent", $hovered: "$background.raised.base",
            $focused: "$hue.interactive.200", $selected: "transparent",
          },
          secondary: { base: "transparent" }, destructive: { base: r("danger") },
        },
        formfield: { base: "$background.base" },
        feedback: Object.fromEntries(["error", "warning", "success", "info"].map((name) => [name, { base: "$background.base" }])),
      },
      border: { base: r("border") },
      scrollbar: { base: r("focus") },
      diff: {
        text: { added, removed, context: r("accent"), hunkHeader: violet },
        background: { ...diffBg, context: r("background") },
        highlight: { added, removed },
        lineNumber: { text: r("accent"), background: diffBg },
      },
      syntax: {
        comment: violet, keyword: r("accent"), function: added, variable: text,
        string: added, number: removed, type: added, operator: violet, punctuation: muted,
      },
      markdown: {
        text, heading: r("accent"), link: added, linkText: violet, code: added,
        blockQuote: r("accent"), emphasis: r("accent"), strong: text,
        horizontalRule: c("edge", "violet_light"), listItem: removed,
        listEnumeration: violet, image: added, imageText: violet, codeBlock: muted,
      },
      "@dialog": {
        background: {
          base: "$background.raised.base",
          action: { primary: { $hovered: "$background.raised.high" } },
        },
      },
    };
  }

  const { hue, ...base } = mode(roles, false);
  return JSON.stringify({
    $schema: "https://opencode.ai/theme.json",
    base, dark: { hue }, light: mode(lightRoles, true),
  }, null, 2);
}

function renderOpenCodeRune() {
  const mix = (from, to, amount) => "#" + [1, 3, 5].map((offset) => {
    const start = parseInt(from.slice(offset, offset + 2), 16);
    const end = parseInt(to.slice(offset, offset + 2), 16);
    return Math.round(start + (end - start) * amount).toString(16).padStart(2, "0");
  }).join("");
  const alpha = (hex, amount) => hex + Math.round(amount * 255).toString(16).padStart(2, "0");
  const c = (name, light) => light ? lightRole(name) : role(name);

  const tokens = (light) => {
    const bg = c("background", light);
    const panel = c("panel_bg", light);
    const elevated = c("elevated_bg", light);
    const selection = c("selection_bg", light);
    const border = c("border", light);
    const fg = c("foreground", light);
    const muted = c("foreground_muted", light);
    const accent = c("accent", light);
    const danger = c("danger", light);
    const focus = c("focus", light);
    const success = c("success", light);
    const faint = mix(muted, bg, light ? 0.35 : 0.3);
    const layer3 = mix(elevated, border, 0.35);
    const layer4 = mix(elevated, border, 0.6);
    const out = {
      "background-bg-base": bg,
      "background-bg-deep": mix(bg, "#000000", light ? 0.05 : 0.3),
      "background-bg-layer-01": panel,
      "background-bg-layer-02": mix(elevated, border, 0.2),
      "background-bg-layer-03": layer3,
      "background-bg-layer-04": layer4,
      "background-bg-contrast": fg,
      "background-bg-accent": accent,
      "background-bg-button-neutral": light ? bg : panel,
      "background-bg-icon-button-contrast": fg,
      "background-bg-inverse": fg,
      "background-bg-code-path": selection,
      "text-text-base": fg,
      "text-text-muted": muted,
      "text-text-faint": faint,
      "text-text-accent": accent,
      "text-text-accent-hover": focus,
      "text-text-inverse": bg,
      "text-text-contrast": bg,
      "text-text-code-accent": accent,
      "text-text-code-path": focus,
      "icon-icon-base": fg,
      "icon-icon-muted": muted,
      "icon-icon-faint": faint,
      "icon-icon-contrast": bg,
      "icon-icon-inverse": bg,
      "icon-icon-accent": accent,
      "icon-icon-accent-hover": focus,
      "border-border-base": border,
      "border-border-muted": mix(border, bg, light ? 0.55 : 0.5),
      "border-border-strong": mix(border, fg, 0.3),
      "border-border-inverse": fg,
      "border-border-focus": focus,
      "overlay-simple-overlay-hover": light ? alpha("#000000", 0.04) : alpha("#ffffff", 0.06),
      "overlay-simple-overlay-pressed": light ? alpha("#000000", 0.08) : alpha("#ffffff", 0.1),
      "overlay-simple-overlay-contrast-hover": light ? alpha("#ffffff", 0.12) : alpha("#000000", 0.24),
      "overlay-simple-overlay-contrast-pressed": light ? alpha("#ffffff", 0.24) : alpha("#000000", 0.4),
      "overlay-simple-overlay-scrim": light ? alpha("#000000", 0.4) : alpha("#000000", 0.6),
      "agent-plan-solid": focus,
      "agent-build-solid": success,
      "agent-explore-solid": accent,
      "agent-review-solid": danger,
      "agent-writer-solid": focus,
      "illustration-illustration-layer-01": panel,
      "illustration-illustration-layer-02": layer3,
      "illustration-illustration-layer-03": layer4,
      "blue-500": focus,
      "grey-300": light ? layer3 : mix(panel, border, 0.5),
      "grey-800": light ? fg : panel,
      "text-stronger": fg,
      "text-strong": fg,
      "text-base": fg,
      "text-weak": muted,
      "background-stronger": panel,
      "surface-raised-stronger-non-alpha": elevated,
      "surface-raised-base-hover": mix(elevated, border, 0.5),
      "icon-base": fg,
      "icon-weak-base": muted,
      "icon-warning-base": accent,
      "icon-interactive-base": accent,
      "syntax-comment": focus,
      "syntax-string": success,
      "syntax-keyword": accent,
      "syntax-primitive": accent,
      "syntax-property": accent,
      "syntax-type": success,
      "syntax-constant": danger,
      "syntax-punctuation": muted,
      "syntax-operator": focus,
      "syntax-regexp": danger,
      "syntax-info": focus,
      "syntax-variable": fg,
      "syntax-diff-add": success,
      "syntax-diff-delete": danger,
    };
    const state = (name, tint) => {
      out["state-bg-" + name] = mix(bg, tint, light ? 0.12 : 0.16);
      out["state-fg-" + name] = tint;
      out["state-border-" + name] = mix(bg, tint, light ? 0.32 : 0.28);
    };
    state("info", success);
    state("success", success);
    state("danger", danger);
    state("warning", accent);
    return out;
  };

  const seeds = (light) => ({
    neutral: c("background", light),
    primary: c("accent", light),
    success: c("success", light),
    warning: c("accent", light),
    error: c("danger", light),
    info: c("success", light),
    interactive: c("focus", light),
    diffAdd: c("success", light),
    diffDelete: c("danger", light),
  });

  const luaMap = (values) => Object.entries(values).map(([name, value]) => "                [\"" + name + "\"] = " + JSON.stringify(value) + ",").join("\n");
  const seedFields = (values) => Object.entries(values).map(([name, value]) => "                " + name + " = " + JSON.stringify(value) + ",").join("\n");

  return [
    "--!strict",
    "local plugin = require(\"@opencode/plugin\")",
    "",
    "-- Generated by build.mjs from ../hyprway.json.",
    "-- Rune builds before PR #1229 store this theme but do not draw it yet.",
    "return plugin.defineWindow(function(ctx)",
    "    ctx:AddTheme({",
    "        id = \"hyprway\",",
    "        name = \"Hyprway\",",
    "        light = {",
    "            seeds = {",
    seedFields(seeds(true)),
    "            },",
    "            overrides = {",
    luaMap(tokens(true)),
    "            },",
    "        },",
    "        dark = {",
    "            seeds = {",
    seedFields(seeds(false)),
    "            },",
    "            overrides = {",
    luaMap(tokens(false)),
    "            },",
    "        },",
    "    })",
    "end)",
    "",
  ].join("\n");
}

function renderOpenCodeRuneManifest() {
  return [
    "id = \"hyprway\"",
    "name = \"Hyprway\"",
    "version = \"1.0.0\"",
    "contract = \"1.0\"",
    "description = \"Hyprway, generated from the OpenCode CLI theme\"",
    "",
  ].join("\n");
}

function renderGtk() {
  const definitions = {
    theme_bg_color: role("background"),
    theme_fg_color: role("foreground"),
    theme_base_color: role("panel_bg"),
    theme_text_color: role("foreground"),
    theme_selected_bg_color: role("focus"),
    theme_selected_fg_color: role("on_accent"),
    insensitive_bg_color: role("elevated_bg"),
    insensitive_fg_color: role("foreground_muted"),
    borders: role("border"),
    accent_bg_color: role("focus"),
    accent_fg_color: role("on_accent"),
    accent_color: role("focus"),
    window_bg_color: role("background"),
    window_fg_color: role("foreground"),
    view_bg_color: role("background"),
    view_fg_color: role("foreground"),
    headerbar_bg_color: role("elevated_bg"),
    headerbar_fg_color: role("foreground"),
    popover_bg_color: role("elevated_bg"),
    popover_fg_color: role("foreground"),
    card_bg_color: role("elevated_bg"),
    card_fg_color: role("foreground"),
    dialog_bg_color: role("panel_bg"),
    dialog_fg_color: role("foreground"),
    success_color: role("success"),
    warning_color: role("accent"),
    error_color: role("danger"),
  };
  return [
    "/* Generated from hyprway. */",
    ...Object.entries(definitions).map(([name, value]) => `@define-color ${name} ${value};`),
  ].join("\n");
}

function renderClaude(scheme = "dark") {
  const token = {
    claude: "violet", claudeShimmer: "mint",
    claudeBlue_FOR_SYSTEM_SPINNER: "violet", claudeBlueShimmer_FOR_SYSTEM_SPINNER: "mint",
    text: "text", inverseText: "background", inactive: "pink", inactiveShimmer: "mint_tint",
    subtle: "violet", suggestion: "mint", permission: "violet", permissionShimmer: "mint",
    remember: "mint", background: roles.background, success: "mint", error: "signal",
    warning: "signal", warningShimmer: "mint_tint", merged: "mint", promptBorder: "pink",
    promptBorderShimmer: "mint", planMode: "mint", autoAccept: "mint", bashBorder: "pink",
    ide: "mint", fastMode: "pink", fastModeShimmer: "mint_tint", diffAdded: "surface",
    diffRemoved: "edge", diffAddedDimmed: roles.elevated_bg, diffRemovedDimmed: roles.panel_bg,
    diffAddedWord: "mint", diffRemovedWord: "signal", userMessageBackground: roles.elevated_bg,
    userMessageBackgroundHover: "surface", messageActionsBackground: "surface",
    bashMessageBackgroundColor: roles.panel_bg, memoryBackgroundColor: roles.elevated_bg,
    selectionBg: roles.selection_bg, rate_limit_fill: "violet", rate_limit_empty: "edge",
    briefLabelYou: "pink", briefLabelClaude: "violet", professionalBlue: "violet",
    chromeYellow: "pink", clawd_body: "violet", clawd_background: "background",
    rainbow_red: "signal", rainbow_orange: "pink", rainbow_yellow: "mint_tint",
    rainbow_green: "mint", rainbow_blue: "mint", rainbow_indigo: "violet",
    rainbow_violet: "violet", rainbow_red_shimmer: "pink", rainbow_orange_shimmer: "mint_tint",
    rainbow_yellow_shimmer: "mint_tint", rainbow_green_shimmer: "mint",
    rainbow_blue_shimmer: "mint", rainbow_indigo_shimmer: "violet",
    rainbow_violet_shimmer: "violet", red_FOR_SUBAGENTS_ONLY: "signal",
    blue_FOR_SUBAGENTS_ONLY: "mint", green_FOR_SUBAGENTS_ONLY: "mint",
    yellow_FOR_SUBAGENTS_ONLY: "mint_tint", purple_FOR_SUBAGENTS_ONLY: "violet",
    orange_FOR_SUBAGENTS_ONLY: "pink", pink_FOR_SUBAGENTS_ONLY: "pink",
    cyan_FOR_SUBAGENTS_ONLY: "mint",
  };
  if (scheme === "light") {
    const lightTokens = {
      background: "background_light", panel: "lavender_light", surface: "lavender_light",
      edge: "lavender_light", text: "text_light", pink: "pink_light", mint_tint: "pink_light",
      signal: "signal_light", violet: "violet_light", mint: lightRoles.focus,
    };
    for (const name of Object.keys(token)) {
      token[name] = lightTokens[token[name]] ?? token[name];
    }
    Object.assign(token, {
      background: lightRoles.background, inverseText: lightRoles.on_accent,
      text: lightRoles.foreground, clawd_background: lightRoles.background,
      claudeShimmer: lightRoles.accent, claudeBlueShimmer_FOR_SYSTEM_SPINNER: lightRoles.accent,
      permissionShimmer: lightRoles.accent,
      userMessageBackground: lightRoles.elevated_bg,
      userMessageBackgroundHover: lightRoles.background,
      messageActionsBackground: lightRoles.elevated_bg,
      bashMessageBackgroundColor: lightRoles.panel_bg,
      memoryBackgroundColor: lightRoles.elevated_bg, selectionBg: lightRoles.selection_bg,
      diffAdded: "mint_tint", diffRemoved: "lavender_light",
      diffAddedDimmed: lightRoles.elevated_bg, diffRemovedDimmed: lightRoles.panel_bg,
      diffAddedWord: "mint_tint", diffRemovedWord: "pink_light",
    });
  }
  return JSON.stringify({
    name: scheme === "light" ? "Hyprway Light" : "Hyprway",
    base: scheme,
    overrides: Object.fromEntries(Object.entries(token).map(([name, nameToken]) => [name, color(nameToken)])),
  }, null, 2);
}

// Pi themes are single-appearance, so dark and light are rendered as separate files.
function renderPi(schemeRoles, light) {
  const r = (name) => color(schemeRoles[name]);
  const c = (dark, bright) => color(light ? bright : dark);
  const vars = {
    text: r("foreground"), muted: r("foreground_muted"), accent: r("accent"),
    violet: r("focus"), mint: r("success"), signal: r("danger"), border: r("border"),
    panel: r("panel_bg"), raised: r("elevated_bg"), selection: r("selection_bg"),
    diffAddedBg: c("surface", "mint_tint"), diffRemovedBg: c("edge", "lavender_light"),
  };
  return JSON.stringify({
    $schema: "https://pi.dev/schemas/theme.schema.json",
    name: light ? "hyprway-light" : "hyprway",
    appearance: light ? "light" : "dark",
    vars,
    colors: {
      accent: "accent", border: "muted", borderAccent: "accent", borderMuted: "border",
      success: "mint", error: "signal", warning: "accent", muted: "muted", dim: "muted",
      text: "text", thinkingText: "muted", selectedBg: "selection",
      scrollbarTrack: "border", scrollbarThumb: "violet",
      userMessageBg: "raised", userMessageText: "text",
      customMessageBg: "panel", customMessageText: "muted", customMessageLabel: "violet",
      toolPendingBg: "panel", toolSuccessBg: "diffAddedBg", toolErrorBg: "diffRemovedBg",
      toolTitle: "text", toolOutput: "muted",
      mdHeading: "accent", mdLink: "mint", mdLinkUrl: "muted", mdCode: "mint",
      mdCodeBlock: "muted", mdCodeBlockBorder: "border", mdQuote: "accent",
      mdQuoteBorder: "accent", mdHr: c("edge", "violet_light"), mdListBullet: "signal",
      toolDiffAdded: "mint", toolDiffRemoved: "signal", toolDiffContext: "accent",
      syntaxComment: "violet", syntaxKeyword: "accent", syntaxFunction: "mint",
      syntaxVariable: "text", syntaxString: "mint", syntaxNumber: "signal",
      syntaxType: "mint", syntaxOperator: "violet", syntaxPunctuation: "muted",
      thinkingOff: "border", thinkingMinimal: "muted", thinkingLow: "mint",
      thinkingMedium: "violet", thinkingHigh: "accent", thinkingXhigh: "signal",
      thinkingMax: "signal", bashMode: "mint",
    },
    export: { pageBg: r("background"), cardBg: r("panel_bg"), infoBg: r("elevated_bg") },
  }, null, 2);
}

write("waybar/theme.css", renderCss(roles));
write("waybar/style-light.css", `@import url("style.css");\n\n${renderCss(lightRoles)}`);
write("rofi/theme.rasi", renderRofi(roles));
write("nvim/lua/config/palette.lua", renderLua());
write("kitty/dark-theme.auto.conf", renderKittyDark());
write("kitty/light-theme.auto.conf", renderKittyLight());
write("kitty/no-preference-theme.auto.conf", renderKittyLight());
write("swaync/theme.css", renderSwaync());
write("zsh/theme.zsh", renderZsh());
write("lazygit/theme.yml", renderLazygit());
write("btop/themes/minimal.theme", renderBtop());
write("yazi/theme.toml", renderYazi());
write("yazi/flavors/hyprway-dark.yazi/flavor.toml", renderYaziFlavor(roles));
write("yazi/flavors/hyprway-dark.yazi/tmtheme.xml", renderYaziTmTheme(roles, "Hyprway Dark"));
write("yazi/flavors/hyprway-light.yazi/flavor.toml", renderYaziFlavor(lightRoles));
write("yazi/flavors/hyprway-light.yazi/tmtheme.xml", renderYaziTmTheme(lightRoles, "Hyprway Light"));
write("opencode/themes/hyprway.json", renderOpenCode());
write("theme/opencode-rune/hyprway/plugin.toml", renderOpenCodeRuneManifest());
write("theme/opencode-rune/hyprway/init.luau", renderOpenCodeRune());
write("claude/themes/hyprway.json", renderClaude());
write("claude/themes/hyprway-light.json", renderClaude("light"));
write("pi/themes/hyprway.json", renderPi(roles, false));
write("pi/themes/hyprway-light.json", renderPi(lightRoles, true));
write("gtk-3.0/gtk.css", renderGtk());
write("gtk-4.0/gtk.css", renderGtk());

if (checkOnly && stale) process.exitCode = 1;

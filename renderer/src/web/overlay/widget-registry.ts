import type { Component } from "vue";
import type { WidgetSpec } from "./interfaces";
import WidgetTimer from "../stopwatch/WidgetTimer.vue";
import WidgetStashSearch from "../stash-search/WidgetStashSearch.vue";
import WidgetMenu from "./WidgetMenu.vue";
import PriceCheckWindow from "@/web/price-check/PriceCheckWindow.vue";
import WidgetItemCheck from "@/web/item-check/WidgetItemCheck.vue";
import WidgetImageStrip from "./WidgetImageStrip.vue";
import WidgetDelveGrid from "./WidgetDelveGrid.vue";
import WidgetItemSearch from "../item-search/WidgetItemSearch.vue";
import WidgetSettings from "../settings/SettingsWindow.vue";
import WidgetXpTracker from "../leveling/WidgetXpTracker.vue";
import WidgetNotepad from "../notepad/WidgetNotepad.vue";
import WidgetLibrary from "../library/WidgetLibrary.vue";
import WidgetCurrencyCalc from "./currency-calc/WidgetCurrencyCalc.vue";
import WidgetNetWorth from "./net-worth/WidgetNetWorth.vue";
import WidgetRateMeter from "./rate-meter/WidgetRateMeter.vue";
import WidgetDeathRecap from "./death-recap/WidgetDeathRecap.vue";
import WidgetCampaignNotes from "./campaign-notes/WidgetCampaignNotes.vue";
import WidgetSessionAnalytics from "./session-analytics/WidgetSessionAnalytics.vue";
import WidgetCurrencyTrends from "./currency-trends/WidgetCurrencyTrends.vue";
import WidgetMapNotes from "./map-notes/WidgetMapNotes.vue";
import WidgetWhisperLog from "./whisper-log/WidgetWhisperLog.vue";

type WidgetComponent = Component & { widget: WidgetSpec };

export const registry = {
  widgets: [] as WidgetComponent[],

  getWidgetComponent(wmType: string) {
    return this.widgets.find((component) => component.widget.type === wmType);
  },
};

// Core
registry.widgets.push(WidgetMenu as unknown as WidgetComponent);
registry.widgets.push(WidgetSettings as unknown as WidgetComponent);
// Extra
registry.widgets.push(WidgetItemSearch as unknown as WidgetComponent);
registry.widgets.push(WidgetXpTracker as unknown as WidgetComponent);
registry.widgets.push(WidgetTimer as unknown as WidgetComponent);
registry.widgets.push(WidgetStashSearch as unknown as WidgetComponent);
registry.widgets.push(PriceCheckWindow as unknown as WidgetComponent);
registry.widgets.push(WidgetItemCheck as unknown as WidgetComponent);
registry.widgets.push(WidgetImageStrip as unknown as WidgetComponent);
registry.widgets.push(WidgetDelveGrid as unknown as WidgetComponent);
registry.widgets.push(WidgetNotepad as unknown as WidgetComponent);
registry.widgets.push(WidgetLibrary as unknown as WidgetComponent);
registry.widgets.push(WidgetCurrencyCalc as unknown as WidgetComponent);
registry.widgets.push(WidgetNetWorth as unknown as WidgetComponent);
registry.widgets.push(WidgetRateMeter as unknown as WidgetComponent);
registry.widgets.push(WidgetDeathRecap as unknown as WidgetComponent);
registry.widgets.push(WidgetCampaignNotes as unknown as WidgetComponent);
registry.widgets.push(WidgetSessionAnalytics as unknown as WidgetComponent);
registry.widgets.push(WidgetCurrencyTrends as unknown as WidgetComponent);
registry.widgets.push(WidgetMapNotes as unknown as WidgetComponent);
registry.widgets.push(WidgetWhisperLog as unknown as WidgetComponent);

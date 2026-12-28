// Campaign-notes dataset: per-zone "what to do here" notes and level-gated gem /
// skill reminders for the PoE2 campaign. Pure data, no I/O.
//
// SCOPE / CAVEATS (starter set — easy to extend):
//   - Keyed by the internal area id the client log exposes, lower-cased, the same
//     id the leveling module stores as `zoneName` (the in-code default is
//     "g1_1" = The Riverbank; town ids follow the observed "g1_town" shape).
//   - Acts 1-3 of the current Early-Access campaign are covered along the main
//     quest path, plus the act towns. "Cruel" (the second pass of Acts 1-3) and
//     endgame maps are NOT in the table yet; they fall back to act-level guidance
//     (see `fallbackNoteFor` in campaign-notes.ts).
//   - The numeric suffix -> zone mapping past the confirmed "g1_1" anchor and the
//     "_town" ids is a best-effort ordering and should be reconciled against
//     captured live logs. Zone names and the advice itself are real PoE2 content.
//   - Gem reminders are deliberately class-agnostic leveling milestones (support
//     slots, utility auras, resistance checks), not a build-specific gem list.
//
// To extend: add a `CampaignNote` with the area id (lower-case), act, zone name,
// a one-line note and optional `gems` (ascending by level).

import type { CampaignNote } from "./types";

export const CAMPAIGN_NOTES: readonly CampaignNote[] = [
  // ----- Act 1 -------------------------------------------------------------
  {
    area: "g1_1",
    act: 1,
    zone: "The Riverbank",
    note: "Opening zone. Grab your first weapon and skill gem, kill packs to reach level 2 before the first boss.",
    gems: [
      {
        level: 1,
        gem: "Slot your main Uncut Skill Gem",
        note: "Put your primary attack/spell in now; it carries the whole act.",
      },
      {
        level: 2,
        gem: "Add a movement skill",
        note: "A dash/leap makes the whole campaign faster and dodges slams.",
      },
    ],
  },
  {
    area: "g1_2",
    act: 1,
    zone: "Clearfell",
    note: "Follow the path to the Grelwood; the waypoint to Clearfell Encampment is here.",
    gems: [
      {
        level: 4,
        gem: "Add your first support gem to your main skill",
        note: "Pick damage (e.g. added damage) or a quality-of-life support.",
      },
    ],
  },
  {
    area: "g1_town",
    act: 1,
    zone: "Clearfell Encampment",
    note: "Act 1 town. Spend gold at the vendor, socket new gems, and hand in quests for passive/skill points.",
    gems: [
      {
        level: 4,
        gem: "Buy / cut an Uncut Support Gem",
        note: "Keep your main skill at its max support slots for your level.",
      },
      {
        level: 8,
        gem: "Slot a second support + a utility (aura/herald or a curse)",
        note: "A herald or a curse is a flat damage boost for the rest of the act.",
      },
    ],
  },
  {
    area: "g1_3",
    act: 1,
    zone: "Grelwood",
    note: "Find the Grelwood; the Mud Burrow (Devourer) side area gives an early skill point.",
  },
  {
    area: "g1_4",
    act: 1,
    zone: "Hunting Grounds",
    note: "Clear toward Freythorn. Watch for the Crowbell packs; keep moving between packs.",
    gems: [
      {
        level: 8,
        gem: "You should have a 3-gem main skill by now",
        note: "If a socket is empty, cut another support before the next boss.",
      },
    ],
  },
  {
    area: "g1_5",
    act: 1,
    zone: "Freythorn",
    note: "Ritual encounter. Clear the three altars before the King in the Mists; good gear/gem drops here.",
  },
  {
    area: "g1_6",
    act: 1,
    zone: "Ogham Farmlands",
    note: "Push to Ogham Village. The Bloated Miller boss hits hard; keep your flasks topped up.",
  },
  {
    area: "g1_7",
    act: 1,
    zone: "Ogham Village",
    note: "Clear to the Manor Ramparts. Pick up any life/resist gear upgrades before the Manor.",
    gems: [
      {
        level: 12,
        gem: "Add a defensive layer (molten shell / a guard, or an evasion/armour buff)",
        note: "Act 1 boss and Act 2 openers spike damage; a panic button helps.",
      },
    ],
  },
  {
    area: "g1_8",
    act: 1,
    zone: "Ogham Manor",
    note: "Act 1 finale (Count Geonor). Dodge the ice slams; this unlocks travel to Act 2.",
  },

  // ----- Act 2 -------------------------------------------------------------
  {
    area: "g2_town",
    act: 2,
    zone: "The Ardura Caravan",
    note: "Act 2 hub (the caravan). Re-check resistances, buy gear, and keep your gem links current before the desert.",
    gems: [
      {
        level: 14,
        gem: "Cap or top up your elemental resistances",
        note: "Act 2 adds heavy elemental damage; buy resist gear from the vendor.",
      },
      {
        level: 16,
        gem: "Slot a second skill (control/secondary damage) with a support",
        note: "A second skill covers what your main skill is bad at (ranged, AoE).",
      },
    ],
  },
  {
    area: "g2_1",
    act: 2,
    zone: "Vastiri Outskirts",
    note: "Desert opening. Find the caravan, then head out to the Mawdun Quarry / Traitor's Passage.",
  },
  {
    area: "g2_2",
    act: 2,
    zone: "Mawdun Quarry",
    note: "Grab the Mortar and clear through; a skill point and early access to the mine reward are here.",
  },
  {
    area: "g2_3",
    act: 2,
    zone: "The Halani Gates",
    note: "Open the gates with the caravan. Clear the surrounding packs for XP before pushing deeper.",
    gems: [
      {
        level: 20,
        gem: "Add a third support to your main skill",
        note: "By mid-Act 2 your main skill should be close to fully linked.",
      },
    ],
  },
  {
    area: "g2_4",
    act: 2,
    zone: "Keth",
    note: "Find the Lost City; the Trial of the Sekhemas entrance (Ascendancy) is in this stretch.",
  },
  {
    area: "g2_5",
    act: 2,
    zone: "The Spires of Deshar",
    note: "Climb to Azak's lair. Ranged mobs on ledges; a secondary ranged/AoE skill helps a lot here.",
  },
  {
    area: "g2_6",
    act: 2,
    zone: "Dreadnought",
    note: "Act 2 finale (Jamanra). Phase-heavy fight; keep moving and save your guard skill for the storm.",
  },

  // ----- Act 3 -------------------------------------------------------------
  {
    area: "g3_town",
    act: 3,
    zone: "Ziggurat Encampment",
    note: "Act 3 hub. Resistances should be capped now; upgrade weapon damage and refresh every gem link.",
    gems: [
      {
        level: 24,
        gem: "Re-cap resistances and check your gem levels",
        note: "Cut your Uncut gems up to the highest level you can use.",
      },
      {
        level: 28,
        gem: "Add a utility/defensive skill if you dropped one (curse, herald, guard)",
        note: "Act 3 and Cruel punish thin defences; keep a full utility setup.",
      },
    ],
  },
  {
    area: "g3_1",
    act: 3,
    zone: "Sandswept Marsh",
    note: "Jungle/swamp opening. Head for the Chimeral Wetlands and the Jiquani ruins.",
  },
  {
    area: "g3_2",
    act: 3,
    zone: "Jungle Ruins",
    note: "Find the Temple of Kopec. Dense packs here are great XP; clear fully if under-levelled.",
  },
  {
    area: "g3_3",
    act: 3,
    zone: "The Venom Crypts",
    note: "Poison-heavy area. Chaos/poison resist and life flasks with bleed/poison removal help.",
  },
  {
    area: "g3_4",
    act: 3,
    zone: "Jiquani's Machinarium",
    note: "Mechanical complex. Blackjaw and the lab puzzles; grab the skill point rewards.",
    gems: [
      {
        level: 32,
        gem: "Your main skill should be fully linked",
        note: "If not, prioritise support gems over a second skill before the finale.",
      },
    ],
  },
  {
    area: "g3_5",
    act: 3,
    zone: "The Drowned City",
    note: "Push toward Aggorat and the Temple. Strong mobs; keep flasks and a guard skill ready.",
  },
  {
    area: "g3_6",
    act: 3,
    zone: "Aggorat",
    note: "Act 3 finale approach (the Temple of Chaos / Doryani). Cap chaos resist if you can before the boss.",
  },
] as const;

import { BlocksIcon, FootprintsIcon } from "lucide-react";

export const GAME_FEATURES = [
  {
    to: "/minecraft-mods",
    searchTerms: ["minecraft", "mods", "lunar", "install", "fabric", "modrinth"],
    title: "Minecraft mods",
    detail: "Install and manage mods in Lunar Client",
    icon: BlocksIcon,
  },
  {
    to: "/roblox-afk",
    title: "Roblox AFK script",
    detail: "Keep your Mac awake and walk in Roblox Player",
    icon: FootprintsIcon,
    searchTerms: ["roblox", "afk", "keep awake", "auto walk", "macro"],
  },
] as const;

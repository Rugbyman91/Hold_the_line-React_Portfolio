import human from "../assets/factions/human.svg"
import elf from "../assets/factions/elf.svg"
import dwarf from "../assets/factions/dwarf.svg"
import orc from "../assets/factions/orc.svg"
import beast from "../assets/factions/beast.svg"
import undead from "../assets/factions/undead.svg"
import dragon from "../assets/factions/dragon.svg"

// Look of each faction's banner: cloth colour + a second colour for the icon and name ribbon.
// Icons: game-icons.net (CC BY 3.0) by Lorc, Delapouite, Caro Asercion and Faithtoken.
export const factionStyles = {
    human: { icon: human, cloth: ["#2f62d6", "#1a3c96"], accent: "#f0c45a", accentText: "#14295e" },
    elf: { icon: elf, cloth: ["#4f7a2e", "#2c4a19"], accent: "#5e3618", accentText: "#f1e2c4" },
    dwarf: { icon: dwarf, cloth: ["#24427f", "#12224a"], accent: "#e3925a", accentText: "#12224a" },
    orc: { icon: orc, cloth: ["#b0b01e", "#6f700c"], accent: "#1f1c07", accentText: "#e3e66e" },
    beast: { icon: beast, cloth: ["#a4432a", "#6a2414"], accent: "#5cc2b4", accentText: "#10332f" },
    undead: { icon: undead, cloth: ["#8a3fd1", "#55208f"], accent: "#ece4cc", accentText: "#3d1766" },
    dragon: { icon: dragon, cloth: ["#8e1f35", "#561020"], accent: "#e0b04a", accentText: "#4a0d1a" },
}

export const ICON_CREDITS = "Faction icons by Lorc, Delapouite, Caro Asercion and Faithtoken (game-icons.net, CC BY 3.0)"

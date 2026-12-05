/** The desktop wallpaper follows the time on campus unless the student picks one. No React here. */
export type Daypart = "dawn" | "day" | "dusk" | "night";
export type WallpaperChoice = "auto" | Daypart;

export const wallpaperKey = "4pointo.wallpaper";
export const wallpaperChoices: { id: WallpaperChoice; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "dawn", label: "Sunrise" },
  { id: "day", label: "Day" },
  { id: "dusk", label: "Sunset" },
  { id: "night", label: "Night" },
];

export function isWallpaperChoice(value: unknown): value is WallpaperChoice {
  return wallpaperChoices.some((choice) => choice.id === value);
}

/** Sunrise 5:30–8, day 8–5, sunset 5–7:30, night after that, all in San José time. */
export function daypartAt(date = new Date()): Daypart {
  const [hour, minute] = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "numeric", hourCycle: "h23" })
    .formatToParts(date).filter((part) => part.type === "hour" || part.type === "minute").map((part) => Number(part.value));
  const time = hour + minute / 60;
  return time >= 5.5 && time < 8 ? "dawn" : time >= 8 && time < 17 ? "day" : time >= 17 && time < 19.5 ? "dusk" : "night";
}

/** The sky's base color, which the phone's status bar and the browser's title bar take on. */
export const skyColors: Record<Daypart, string> = { dawn: "#f7ede6", day: "#f5f2eb", dusk: "#f6e2d3", night: "#111522" };

/**
 * How the iPhone app (added to the home screen) draws its status bar. It ignores the theme-color
 * tag and keeps a light bar, so after dark the bar steps aside and the night sky shows behind
 * white status icons. The page pads its top edge with the safe area to make room.
 */
export function statusBarStyleAt(date = new Date()) {
  return daypartAt(date) === "night" ? "black-translucent" : "default";
}

export function setSkyColor(daypart: Daypart) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", skyColors[daypart]);
}

/**
 * Same rules as daypartAt, run before first paint so the page never flashes the wrong sky.
 *
 * It also adds the theme-color tag, which Next's viewport export doesn't render: React matches the
 * tags in <head> by their attributes, so a server tag recolored here looks like a different tag,
 * and React would add a second, daytime one next to it.
 */
export const wallpaperScript = `try{var c="auto";try{c=JSON.parse(localStorage.getItem("${wallpaperKey}"))||"auto"}catch(e){}var p=c;if(["dawn","day","dusk","night"].indexOf(c)<0){var f=new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",hour:"numeric",minute:"numeric",hourCycle:"h23"}).formatToParts(new Date()),h=0,m=0;f.forEach(function(x){if(x.type==="hour")h=+x.value;if(x.type==="minute")m=+x.value});var t=h+m/60;p=t>=5.5&&t<8?"dawn":t>=8&&t<17?"day":t>=17&&t<19.5?"dusk":"night"}document.documentElement.dataset.daypart=p;var k=${JSON.stringify(skyColors)}[p]||"${skyColors.day}",g=document.querySelector('meta[name="theme-color"]');if(!g){g=document.createElement("meta");g.name="theme-color";document.head.appendChild(g)}g.setAttribute("content",k)}catch(e){}`;

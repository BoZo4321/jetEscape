import { api } from "../api/client";
import type { LeaderboardEntry } from "../api/types";
import { myNickname, scoreText, textEl, timeText } from "../board/board";

/**
 * Players' leaderboard (read-only, phone first). Opened from the results screen with
 * ?me=<nickname as stored>; that row is highlighted. Never links to /admin.
 */

const POLL_MS = 5000;
/** Enough rows that most players find themselves; the API caps it at 100. */
const LIMIT = 100;
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const me = myNickname(location.search);
let scrolled = false;

function render(list: readonly LeaderboardEntry[]): void {
  const ol = el<HTMLOListElement>("list");
  if (list.length === 0) {
    ol.replaceChildren(textEl("li", "No results yet.", "empty"));
    return;
  }
  let mine: HTMLLIElement | null = null;
  let myRank = 0;
  ol.replaceChildren(
    ...list.map((e, i) => {
      const li = document.createElement("li");
      if (e.ending === "hero") li.classList.add("hero");
      if (me !== null && e.nickname === me) {
        li.classList.add("mine");
        mine = li;
        myRank = i + 1;
      }
      li.append(
        textEl("span", `${i + 1}.`, "rank"),
        textEl("span", e.nickname, "name"),
        textEl("span", scoreText(e.score), "score"),
        textEl("span", timeText(e.timeMs), "time"),
      );
      return li;
    }),
  );
  const box = el("me");
  if (me !== null) {
    box.hidden = false;
    box.textContent = myRank > 0 ? `You are #${myRank}, ${me}.` : `${me}: your result is not in the top ${LIMIT} yet.`;
  }
  if (mine !== null && !scrolled) {
    scrolled = true;
    (mine as HTMLLIElement).scrollIntoView({ block: "center" });
  }
}

async function poll(): Promise<void> {
  const status = el("status");
  try {
    render(await api.getLeaderboard(LIMIT));
    status.textContent = `updated ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
    status.className = "";
  } catch {
    status.textContent = "offline – retrying";
    status.className = "off";
  }
  setTimeout(() => void poll(), POLL_MS);
}

void poll();

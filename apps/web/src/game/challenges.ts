import type { CardTheme } from "../ui/popup";

export interface QuizData {
  sys: string;
  th: CardTheme;
  q: string;
  /** Option texts; the correct one is in the shared answer key (same order). */
  o: readonly string[];
  x: string;
  how?: string;
  code?: string;
}

export interface QuizChallenge extends QuizData {
  t: "quiz";
}

export interface MinigameChallenge {
  t: "binary" | "stack" | "regex" | "merge" | "bug" | "final";
  sys: string;
  th: CardTheme;
}

export type Challenge = QuizChallenge | MinigameChallenge;

export const CH: readonly (readonly Challenge[] | null)[] = [null,
 [{t:'quiz',sys:'SYS_01 // KNOWLEDGE CHECK',th:'green',q:'Which data structure follows LIFO order?',o:['Queue','Stack','Hash map','Binary search tree'],x:'A stack hands back the item you added most recently, like a pile of plates. A queue is the opposite: first in, first out. The debugger\'s call stack works exactly like this.'},
  {t:'binary',sys:'SYS_02 // BINARY LOCK',th:'green'},
  {t:'stack',sys:'SYS_03 // STACK RECOVERY',th:'green'}],
 [{t:'quiz',sys:'SYS_04 // KNOWLEDGE CHECK',th:'cyan',q:'What is the worst-case time complexity of binary search on a sorted array of n elements with constant-time indexing?',o:['O(1)','O(log n)','O(n)','O(n log n)'],x:'Each comparison throws away half of the remaining items, so 1,000,000 items need only about 20 steps. That is O(log n).'},
  {t:'regex',sys:'SYS_05 // REGEX FIREWALL',th:'cyan'},
  {t:'merge',sys:'SYS_06 // MERGE CONFLICT',th:'cyan'}],
 [{t:'quiz',sys:'SYS_07 // KNOWLEDGE CHECK',th:'red',q:'A directed graph is traversed with DFS using three node states: unvisited, visiting and finished. Which edge proves that a cycle exists?',o:['An edge to an unvisited node','An edge to a visiting node','An edge to any finished node','Any outgoing edge'],x:'A "visiting" node is still on the current path. An edge back to it means you can walk in a loop and return to where you started: a cycle. Edges to finished nodes can be harmless shortcuts.'},
  {t:'bug',sys:'SYS_08 // DEBUGGER',th:'red'},
  {t:'final',sys:'SYS_09 // GIT RESCUE',th:'rose'}]
];
export const KOTLIN: QuizData = {sys:'SYS_10 // KOTLIN CORE',th:'rose',how:'Read the code, then pick what the last line prints.',q:'What does this Kotlin program print?',code:'var factor = 2\nval nums = mutableListOf(1, 2, 3, 4)\nval eager = nums.map { it * factor }.filter { it > 4 }\nval lazy = nums.asSequence()\n    .map { it * factor }.filter { it > 4 }\nfactor = 3\nnums[0] = 5\nprintln(eager.first() to lazy.first())',
  o:['(6, 6)','(6, 15)','(15, 15)','(6, 9)'],x:'<code>eager</code> is a normal list, computed right away while factor is 2: [2, 4, 6, 8] → keep > 4 → [6, 8], so its first item is 6. <code>lazy</code> is a sequence: it does nothing until <code>first()</code> asks for a value. By then nums[0] is 5 and factor is 3, so the first value is 5 × 3 = 15. Output: (6, 15).'};

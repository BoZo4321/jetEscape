/**
 * Test helpers (room jump buttons, __setScore, fixed answers, "Test: fill answer").
 * On in `npm run dev`, off in the production build. Override with VITE_TEST=true / false.
 */
const flag = import.meta.env.VITE_TEST;
export const TEST: boolean = flag === undefined ? import.meta.env.DEV : flag === "true";

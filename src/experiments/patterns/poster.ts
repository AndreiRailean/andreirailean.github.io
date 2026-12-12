import type { PosterRecipe } from "@/experiments/poster"
import type { ExperimentApi } from "@/experiments/patterns/runner"

/**
 * What Patterns looks like when somebody should want to click it.
 *
 * The primary is whole from its first frame — a pattern has no build-up — so
 * the recipe only holds the clock, from its start, so a capture is the same
 * picture each time.
 */
const poster: PosterRecipe<ExperimentApi> = {
  // No preset named, so it captures the primary — what a bare address lands on.
  settings: {},
  prepare: ({ api }) => {
    api.pause(true)
    api.clear()
  },
  // The clock is held, so waiting changes nothing but the chrome, which takes
  // `--ui-fade` to leave.
  dwellMs: 800,
}

export default poster

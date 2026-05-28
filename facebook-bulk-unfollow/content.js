// State shared across the content script lifecycle
const state = {
  running: false,
  unfollowed: 0,
  errors: 0,
  limit: 0,
  message: 'Idle — navigate to your Following page first.',
};

let stopRequested = false;

// ─── Utilities ───────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getState() {
  return { ...state };
}

// ─── DOM helpers ─────────────────────────────────────────────────────────────

/**
 * Find all visible "Following" role=button elements on the page.
 * Facebook renders these as aria-pressed="true" buttons or divs with
 * aria-label containing "Following".
 */
function findFollowingButtons() {
  const candidates = [];

  // Strategy 1: elements with aria-label that contains "Following"
  const byAriaLabel = document.querySelectorAll(
    '[aria-label*="Following"], [aria-label*="following"]'
  );
  byAriaLabel.forEach((el) => {
    if (el.getAttribute('role') === 'button' || el.tagName === 'BUTTON') {
      candidates.push(el);
    }
  });

  // Strategy 2: span text === "Following" inside a clickable ancestor
  if (candidates.length === 0) {
    const spans = document.querySelectorAll('span');
    spans.forEach((span) => {
      if (span.textContent.trim() === 'Following') {
        // Walk up to find the nearest button/role=button
        let el = span.parentElement;
        while (el && el !== document.body) {
          if (
            el.tagName === 'BUTTON' ||
            el.getAttribute('role') === 'button'
          ) {
            candidates.push(el);
            break;
          }
          el = el.parentElement;
        }
      }
    });
  }

  // Deduplicate
  return [...new Set(candidates)];
}

/**
 * After clicking the "Following" button a dropdown/menu appears.
 * We look for an "Unfollow" option in that menu and click it.
 */
async function clickUnfollowInMenu(delay) {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    // Common patterns: [role=menuitem], [role=option], divs/spans with text "Unfollow"
    const items = document.querySelectorAll('[role="menuitem"], [role="option"]');
    for (const item of items) {
      if (/unfollow/i.test(item.textContent)) {
        item.click();
        return true;
      }
    }

    // Fallback: any visible element whose text is exactly "Unfollow"
    const allEls = document.querySelectorAll('span, div, a, button');
    for (const el of allEls) {
      if (
        el.textContent.trim() === 'Unfollow' &&
        el.offsetParent !== null // visible
      ) {
        el.click();
        return true;
      }
    }

    await sleep(150);
  }
  return false;
}

/**
 * Scroll to bottom of the page to trigger Facebook's infinite scroll
 * so more "Following" entries load.
 */
function scrollDown() {
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

// ─── Main loop ────────────────────────────────────────────────────────────────

async function runUnfollowLoop(delay, limit) {
  state.running = true;
  state.unfollowed = 0;
  state.errors = 0;
  state.limit = limit;
  stopRequested = false;

  let consecutiveEmpty = 0;

  state.message = 'Starting…';

  while (!stopRequested) {
    if (limit > 0 && state.unfollowed >= limit) {
      state.message = `Done! Unfollowed ${state.unfollowed} people/pages.`;
      break;
    }

    const buttons = findFollowingButtons();

    if (buttons.length === 0) {
      consecutiveEmpty++;
      if (consecutiveEmpty >= 5) {
        // Try scrolling to load more
        scrollDown();
        await sleep(delay);
        consecutiveEmpty = 0;

        const afterScroll = findFollowingButtons();
        if (afterScroll.length === 0) {
          state.message = `Finished! No more Following buttons found. Unfollowed ${state.unfollowed}.`;
          break;
        }
      } else {
        await sleep(400);
      }
      continue;
    }

    consecutiveEmpty = 0;
    const btn = buttons[0];

    try {
      state.message = `Clicking Following button… (${state.unfollowed} done)`;
      btn.click();
      await sleep(600);

      const unfollowed = await clickUnfollowInMenu(delay);

      if (unfollowed) {
        state.unfollowed++;
        state.message = `Unfollowed ${state.unfollowed} so far…`;
      } else {
        // Menu didn't appear or no Unfollow option — press Escape to dismiss
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        state.errors++;
        state.message = `Could not unfollow one entry (skipped). Errors: ${state.errors}`;
      }
    } catch (err) {
      state.errors++;
      state.message = `Error: ${err.message}`;
    }

    // Wait before processing next entry
    await sleep(delay);
  }

  state.running = false;
  if (stopRequested) {
    state.message = `Stopped by user. Unfollowed ${state.unfollowed}.`;
  }
}

// ─── Message listener ─────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'GET_STATE') {
    sendResponse(getState());
    return true;
  }

  if (msg.type === 'START_UNFOLLOW') {
    if (state.running) {
      sendResponse(getState());
      return true;
    }
    const delay = Math.max(500, msg.delay ?? 1500);
    const limit = Math.max(0, msg.limit ?? 0);
    runUnfollowLoop(delay, limit); // fire-and-forget
    sendResponse(getState());
    return true;
  }

  if (msg.type === 'STOP_UNFOLLOW') {
    stopRequested = true;
    state.message = 'Stopping…';
    sendResponse(getState());
    return true;
  }
});

# X Tweet Cleaner

A browser console script that bulk-deletes your own posts on X (Twitter) that fell below a like threshold, keeping your pinned post and anything that performed well.

Built to clean up an account with 27,000+ posts. It has deleted thousands of low-engagement posts in long unattended runs.

## Features

- **Like threshold** – deletes posts under `LIKE_THRESHOLD` likes (default 100); keeps everything at or above it
- **Skips pinned posts and reposts**
- **Auto-detects your handle** from the signed-in account
- **Rate-limit aware** – paces deletions, and after repeated failures rests for 10 minutes before resuming
- **Patient loading** – when X stalls, it nudges the timeline, clicks X's "Retry" button, and backs off up to 2 minutes between checks instead of quitting early
- **Retries** failed posts up to 3 times
- **Dry run mode** to preview what would be deleted
- **Stop anytime** with `stopDeleter = true`

## Usage

1. Sign in to X in Chrome and open one of:
   - your profile or its **Replies** tab, or
   - a search (best for large accounts):
     `from:YOUR_HANDLE since:2016-01-01 until:2017-01-01` → **Latest** tab
2. Open DevTools (F12 / Cmd+Option+J) → **Console**.
3. Paste [`tweet-cleaner.js`](tweet-cleaner.js) and press Enter. (If Chrome blocks pasting, type `allow pasting` first.)

To continue after it finishes, refresh and run it again; it only finds posts that are still there.

## Configuration

| Setting | Default | What it does |
|---|---|---|
| `HANDLE` | `''` (auto) | Your handle, if auto-detect fails |
| `LIKE_THRESHOLD` | `100` | Posts below this are deleted |
| `DRY_RUN` | `false` | `true` logs instead of deleting |
| `DELAY_MS` | `5000` | Pause between deletions |
| `COOLDOWN_MS` | `600000` | Rest after repeated failures |
| `MAX_STALL_MINUTES` | `20` | Give up after this long with nothing loading |

## Tips for large accounts

- X's profile timeline stops loading after a few thousand posts. Use date-range searches instead and work through them a year at a time.
- Keep the tab visible and the computer awake; Chrome throttles hidden tabs.
- Search includes replies, which the Posts tab doesn't show.

## Notes

- **Deletions are permanent.** Run with `DRY_RUN = true` first if you're unsure.
- Works by clicking X's own UI, so it can break when X changes its page structure.
- Use at your own risk and in line with X's terms.

## License

MIT

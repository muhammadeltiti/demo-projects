# Facebook Bulk Unfollow — Chrome Extension

A Chrome extension to bulk-unfollow people and pages on your Facebook account.

## Installation (Developer Mode)

1. Download or clone this folder (`facebook-bulk-unfollow/`)
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the `facebook-bulk-unfollow` folder
5. The extension icon will appear in your toolbar

## How to use

1. Log in to Facebook
2. Navigate to your **Following** page:  
   `https://www.facebook.com/<your-username>/following`  
   *(or use the link inside the extension popup)*
3. Click the extension icon in the Chrome toolbar
4. Optionally adjust the settings:
   - **Delay** — milliseconds between each unfollow action (default 1 500 ms — lower = faster but riskier)
   - **Max to unfollow** — set a cap, or leave at 0 for unlimited
5. Click **Start Unfollowing**
6. Watch the counter go up. Click **Stop** at any time.

## Notes

- Facebook's UI changes frequently. If the tool stops finding buttons, try reloading the Following page and restarting.
- Keep the delay at 1 500 ms or higher to avoid Facebook's rate limits.
- The extension only touches *your own* account and does not store or send any data externally.

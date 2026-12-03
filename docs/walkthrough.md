# 60-second project walkthrough

1. Open RepoRescue and paste a public GitHub URL (or choose **Sample repo**).
2. Point out the overview metrics and visual dependency map. Click a circle to highlight its neighbors; clear it by clicking the selected circle again, empty map space, Escape, or **Clear**.
3. Inspect the node’s imports and dependents, then click a connection to jump to that file.
4. Switch to **Start here** to see heuristic entry-point suggestions.
5. Ask “where is request handled?” and show file paths plus matching line evidence.
6. Open **Guide**, download the Markdown onboarding notes, and mention the guide is generated locally.
7. Show the Performance panel and explain its browser-local measurements.

Use a small public repository for a fast demo. Run `npm start` first. The local backend reads source files from GitHub in memory, returns the capped sample to the browser, and does not persist it.

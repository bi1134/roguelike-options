# Roguelike options

A skill for AI coding agents, for work that you judge by eye or by feel: animation, hit effects, camera, lighting, UI motion.

I kept telling Claude "still not right, try again". Each time I got one new guess, and most guesses missed. Roguelike games handle a choice better: you get three upgrades and pick one. This skill does the same with your work. When you complain about the same thing a second time, the agent stops patching. It builds three different versions, opens them side by side in a small window, and builds the one you pick.

![The picker: the current knight walk beside options A, B and C, each with a Pick button, what you gain and what you lose](docs/picker.gif)

## What you get

- **Three different ideas.** Each option has its own answer to "what is really wrong here?". Weak, medium and strong versions of one fix don't count.
- **The current version beside them**, all on the same clock. You can pause, slow down, or enlarge one.
- **The cost of each option**, as "You gain" and "You lose".
- **Pick, mix or reroll.** Write "A's start with C's ending" and press **Send mix**, or press **Reroll** for three new ideas.

If the real thing takes more than about 3 minutes to build, the agent shows light demos first, such as stick figures or simple shapes.

## Install

You need:

- An AI agent that supports [Agent Skills](https://agentskills.io), can run commands and can look at pictures. I use Claude Code.
- Python 3.10 or newer
- Chrome, Edge, Brave or Chromium for the small window. Without one, the picker opens in your normal browser.
- Node.js 22 or newer, which the agent uses to check its options

The skill itself needs no API key. It goes into the skills folder of your agent:

| Your agent | Folder |
|---|---|
| Claude Code | `~/.claude/skills` |
| Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode | `~/.agents/skills` |

For Claude Code, run this command in PowerShell or a terminal. For another agent, change the folder.

```
git clone https://github.com/bi1134/roguelike-options "$HOME/.claude/skills/roguelike-options"
```

Then start a new chat.

## Use

Work as usual. The skill starts on your second complaint about the same thing:

> **You:** the sparks are too small when I hit the slime
>
> **Agent:** *(makes them bigger)*
>
> **You:** better, but the hit still feels weak
>
> **Agent:** *(opens three options)*

You can also ask for it with "give me 3 options", or type `/roguelike-options` in Claude Code.

If the agent keeps making single fixes, add this to its rules file, such as `CLAUDE.md`, `AGENTS.md` or `GEMINI.md`:

```
When I complain a second time about the same area of something judged by eye, ear or feel, use the roguelike-options skill instead of another single fix.
```

## Good to know

- It works with any tool that your agent can use. I use it with Unity, Blender and PixiJS.
- Three options use more of your plan than one fix. A round on a small web game took about 2 minutes.
- If several chats have options ready, the windows open one after another.
- Everything runs on your computer. The picker page can't be reached from other computers.
- I tested it with Claude Code on Windows 10. I haven't tried other agents, Mac or Linux. If something breaks there, open an issue.

To update, run `git -C "$HOME/.claude/skills/roguelike-options" pull`, with your own folder. To remove the skill, delete that folder.

## License

[MIT](LICENSE)

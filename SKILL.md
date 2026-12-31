---
name: roguelike-options
description: Stops patching and shows 3 truly different options side by side, like a roguelike upgrade screen, then builds the one the user picks. Use it as soon as the user complains a SECOND time about the same area of something judged by eye, ear or feel, even when the new complaint names a different detail and the last fix worked (first the heel, now the foot angle; first the hit spark, now the shake). Covers poses, animation, effects, game feel, camera, lighting, materials, UI motion and sound in Unity, Blender, PixiJS or any other tool. Also use it when the user says "still not right", "it still feels off", "give me options", "show me 3 versions", "let me choose", "reroll", or "mix A and B". Not for crashes, compile errors, wrong numbers, or other problems with one correct answer.
---

# Roguelike Options

A second complaint about the same area means the user and you picture different results. Another single fix is another blind guess. Three visible options let the user point at what they want, which is easier than describing it.

## 1. Write the brief

Collect this from the conversation and the project before inventing anything:

- **Area**: the thing that keeps coming back, named one level above the details. Complaints about a door's handle, hinge and slam are all about "how the door opens".
- **Complaints so far**: every one, oldest first, including those already fixed. Each option must satisfy all of them. An option that brings back an old problem wastes the user's pick.
- **The newest request**: if it names an exact fix, all 3 options include that fix.
- **Fixed limits**: length, loop, rig, art style, camera, performance budget, what the user already said they like.
- **The current version**: look at it. Note the numbers it uses now.

Then write one sentence on what the complaints have in common. That shared cause is usually what the single fixes missed.

Start without asking questions, unless you cannot tell which object the user means.

## 2. Choose 3 different directions

Each option answers "what is really wrong here?" in a different way. Test each pair: if turning one value up or down in A gives you B, they are one option, so replace B. Weak, medium and strong versions of one fix always fail this test.

| Area | Directions that differ |
|---|---|
| Held pose | where the weight sits and the line of the body; width and height of the stance; what hands and weapon do; attitude toward the opponent |
| Body motion | contacts and feet; hips, weight and balance; timing and pose shapes; replace it with reference or captured motion |
| Hits and impacts | time (freeze, slow motion); space (knockback, camera); target's reaction; light and particles |
| Effects | shape and silhouette; timing and decay; colour and value; how it touches the surroundings |
| Movement controls | acceleration curves; forgiveness for late or early input; animation response; camera response |
| Camera | framing; follow delay; reaction to events; lens |
| UI motion | order of appearance; travel path; easing and overshoot; replace motion with colour or scale |

At least one option should leave the current approach behind. If the approach itself is the problem, three repairs of it leave the user with no way out.

Give each option a short name that describes its result, so the user can talk about it.

## 3. Still, demo or real

First ask whether the user is judging something that stands still: a pose, a grip, an angle, framing, colour, a silhouette. Then show **3 still pictures**, one frame per option, and build no movement until one is picked. Make them yourself, because briefing agents takes longer than the pictures. The clip may be moving while the complaint is not: "he looks scared when he draws the sword" is about his pose.

If they are judging movement, timing or feel, estimate how long **one** option takes in the real project, from start to something the user can look at. Count the time to design it and to brief an agent, not only the build command.

- **About 3 minutes or less: build the real thing 3 times.** Skip the demo, and still show all 3.
- **Longer: build 3 light demos.** Use the cheapest form that shows the thing being judged: a 2D stick figure for body motion, plain shapes for effects and camera, a low-resolution viewport clip for a 3D scene. Leave out textures, final models and polish.

A demo has to show the difference the user is choosing between. If the light form hides it, such as finger contact on a stick figure, go one step heavier for that part.

Tell the user in one line which path you took and why.

## 4. Build in parallel

Start 3 agents in one message, one per option. Build them yourself, one after another, when each option is only about 30 lines or when you have no agents: briefing and waiting for 3 agents then takes longer than the work.

Make a round folder outside the project's source files, in the session's scratch or temp folder: `<area>/round-1/`. Give every agent the same brief, plus:

- its own direction, and one line on the other two so it stays away from them
- the only files it may write
- the shared stage: same camera, character, scale, background and start time, so the only difference on screen is the option itself
- the card to fill in (below)
- how to check its own work: the check tools in the board reference, then a comparison with every complaint

**One editor, one driver.** An open Unity editor or Blender session holds one state, and agents that share it overwrite each other. Give each agent its own copy to run in the background, or have agents write separate asset files that you import yourself. Real builds leave the current version untouched and sit beside it inside the project as clearly named variants, because the project has to load them.

Read [references/board.md](references/board.md) for the board format, the ready-made stick figure and the check tools, and pass its path to the agents. The board shows still pictures, drawings, clips, and live web pages. Put a web game on it as live pages: recording clips of something the browser can already run costs most of the round.

## 5. Show the 3 together

The board plays the current version, marked "Now", next to all 3 options, so the user sees what each one changes. For something the user has to play to judge and that cannot run on the board, also put a 1/2/3 switch in the game.

Build it without the window first and look at it yourself. Send back any option that breaks, repeats an old complaint, or looks the same as another. Then open the picker as a **background** command, so that your message with the cards reaches the user while they choose:

```bash
python <skill-dir>/scripts/build_board.py <round-folder> --show
```

A small window opens with a Pick button per option, a field for a mix, and Reroll. It closes on a click, and the command ends and prints the choice (`PICK: B`, sometimes with a `NOTE:` that can run over several lines). That output is the user's answer, so go straight to step 6. `CLOSED` means they closed the window without choosing: wait for their answer in chat. If they answer in chat first, stop the command, which also closes the window. Where no window can open, give them `board.html`.

The user often runs several chats at once, so boards take turns: a window opens only after the one from another chat is closed. Yours may appear late, and the command prints `WAITING` until then. Leave it running, and tell the user in your message that the window may be in the queue and that they can answer in chat instead.

Write the cards in chat too:

```markdown
**A: <name>**
Idea: <what this option thinks is wrong>
Changes: <what is different on screen>
You gain: <...>  You lose: <...>
```

"You lose" is a real cost, such as slower response, more work, or less realism. If an option has none, you have not found it yet.

End with the option you would take, one reason, and what a demo cannot show. Then ask for the choice: A, B, C, a mix, or a reroll, in the window or in chat. Then stop. Applying a favourite before the user answers removes the choice this skill exists to give.

## 6. After the choice

**Pick.** Build it for real, or keep it if it is already real. A picked still settles only that moment, so show the movement around it as a rough before you finish it. Compare the result with the demo and with the full complaint list, because details get lost when a sketch becomes the real thing. Then copy the files that hold the variants to the round folder, so the user can still change their mind, and remove them and the switch from the project.

**Mix.** Name which part comes from which option. Where both options set the same value and the user did not mention it, use the one from the option they named first and tell them. Look at the parts together, because one can change how another looks, and tell the user if so. Clean up as for a pick.

**Reroll.** Make 3 new directions in the next round folder. List the rejected ones in the brief with the user's reason, and reuse none of them. After a second reroll, ask for one reference (a clip, a game, a film), because the brief is missing something that words have not caught.

If the user complains about this area again after a pick, start a new round with the pick as the current version.
